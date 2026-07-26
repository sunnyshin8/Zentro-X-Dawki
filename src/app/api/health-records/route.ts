import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { currentUser } from '@/services/auth/currentUser';
import { recordConsent } from '@/services/consent/consentStore';
import { createHealthDocument, healthDocumentTypes, healthDocumentView, listOwnerHealthDocuments, verifiedDocumentStats } from '@/services/healthDocuments/healthDocumentStore';
import { validateHealthDocumentFile } from '@/services/healthDocuments/healthDocumentValidation';
import { postAuditEvent } from '@/services/javaMicroservice';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';

const metadataSchema = z.object({
  documentType: z.enum(healthDocumentTypes),
  reportDate: z.iso.date().optional(),
  consentConfirmed: z.literal('true'),
  consentPolicyVersion: z.literal('health-document-consent-v1'),
}).strict();

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'health-document-read', 60);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const records = await listOwnerHealthDocuments(user.tenantId, user.id);
  return NextResponse.json({ records: records.map((record) => healthDocumentView(record)), stats: verifiedDocumentStats(records) }, {
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export async function POST(request: NextRequest) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const limited = await enforceRateLimit(request, 'health-document-upload', 10, 60 * 60_000, user.id);
  if (limited) return limited;
  const localContainerValidation = process.env.ZENTRO_LOCAL_CONTAINER_VALIDATION === 'true';
  if (process.env.NODE_ENV === 'production' && !localContainerValidation) {
    return NextResponse.json({
      error: 'Production uploads remain disabled until an approved malware-scanning and encrypted object-storage service is configured.',
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  try {
    const form = await request.formData();
    const parsed = metadataSchema.safeParse({
      documentType: form.get('documentType'), reportDate: form.get('reportDate') || undefined,
      consentConfirmed: form.get('consentConfirmed'), consentPolicyVersion: form.get('consentPolicyVersion'),
    });
    const file = form.get('file');
    if (!parsed.success || !(file instanceof File)) {
      return NextResponse.json({ error: 'Choose a document type, valid report date, file, and confirm consent.' }, { status: 400 });
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'The file must be 10 MB or smaller.' }, { status: 413 });
    }
    const content = Buffer.from(await file.arrayBuffer());
    const validated = validateHealthDocumentFile(file, content);
    const correlationId = crypto.randomUUID();
    await recordConsent({
      tenantId: user.tenantId, userId: user.id, purpose: 'health_document_storage_and_review',
      policyVersion: parsed.data.consentPolicyVersion, status: 'granted', correlationId,
    });
    const record = await createHealthDocument({
      tenantId: user.tenantId, ownerUserId: user.id, documentType: parsed.data.documentType,
      reportDate: parsed.data.reportDate, content, ...validated,
      consentPolicyVersion: parsed.data.consentPolicyVersion,
    });
    postAuditEvent({ eventType: 'health_document.uploaded', actorId: user.id, actorRole: user.role,
      action: 'upload_health_document', resourceType: 'health_document', resourceId: record.id,
      outcome: 'success', correlationId, metadata: JSON.stringify({ document_type: record.documentType,
        size_bytes: record.sizeBytes, security_status: record.securityStatus }) }).catch(() => undefined);
    await recordOperationalEventSafe({ type: 'audit.recorded', tenantId: user.tenantId,
      service: 'health-document-store', workflow: 'health_document_upload', outcome: 'succeeded', correlationId,
      subjectRef: `health-document:${record.id}`, metadata: { document_type: record.documentType,
        status: record.status, security_status: record.securityStatus } });
    return NextResponse.json({ record: healthDocumentView(record) }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const code = error instanceof Error ? error.message : 'upload_failed';
    const messages: Record<string, string> = {
      empty_file: 'The selected file is empty.', file_too_large: 'The file must be 10 MB or smaller.',
      unsupported_or_mismatched_file: 'Only genuine PDF, JPEG, or PNG files are accepted.',
      invalid_filename: 'The filename is invalid or longer than 160 characters.',
      duplicate_document: 'This exact document is already stored in your account.',
    };
    safeLog('warn', 'health_document_upload_failed', { error_code: errorCode(error) });
    return NextResponse.json({ error: messages[code] || 'The health document could not be stored.' }, {
      status: code === 'duplicate_document' ? 409 : messages[code] ? 400 : 500,
    });
  }
}
