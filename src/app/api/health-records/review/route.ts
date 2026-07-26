import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { currentUser } from '@/services/auth/currentUser';
import { hasActiveConsent } from '@/services/consent/consentStore';
import { healthDocumentView, listTenantHealthDocuments, reviewHealthDocument } from '@/services/healthDocuments/healthDocumentStore';
import { postAuditEvent } from '@/services/javaMicroservice';
import { enforceRateLimit } from '@/services/rateLimit';

const reviewSchema = z.object({
  id: z.uuid(), status: z.enum(['verified', 'rejected']), reviewNote: z.string().trim().min(10).max(2000),
}).strict();

export async function GET(request: NextRequest) {
  const user = await currentUser(request);
  if (!user || !['clinician', 'admin'].includes(user.role)) {
    return NextResponse.json({ error: 'Clinician access required.' }, { status: 403 });
  }
  const limited = await enforceRateLimit(request, 'health-document-clinician-read', 60, 60_000, user.id);
  if (limited) return limited;
  const requested = request.nextUrl.searchParams.get('status');
  const status = requested === 'verified' || requested === 'rejected' || requested === 'all' ? requested : 'pending_review';
  const candidates = await listTenantHealthDocuments(user.tenantId, status);
  const records = (await Promise.all(candidates.map(async (record) => ({ record,
    consent: await hasActiveConsent(user.tenantId, record.ownerUserId, 'health_document_storage_and_review') }))))
    .filter((item) => item.consent).map((item) => item.record);
  return NextResponse.json({ records: records.map((record) => healthDocumentView(record, true)) }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function PATCH(request: NextRequest) {
  const user = await currentUser(request);
  if (!user || !['clinician', 'admin'].includes(user.role)) {
    return NextResponse.json({ error: 'Clinician access required.' }, { status: 403 });
  }
  const limited = await enforceRateLimit(request, 'health-document-clinician-review', 30, 60_000, user.id);
  if (limited) return limited;
  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'A status and review note of at least 10 characters are required.' }, { status: 400 });
  try {
    const candidate = (await listTenantHealthDocuments(user.tenantId, 'pending_review'))
      .find((record) => record.id === parsed.data.id);
    if (!candidate) return NextResponse.json({ error: 'Document not found or already reviewed.' }, { status: 409 });
    if (!await hasActiveConsent(user.tenantId, candidate.ownerUserId, 'health_document_storage_and_review')) {
      return NextResponse.json({ error: 'The patient has withdrawn document-review consent.' }, { status: 403 });
    }
    const record = await reviewHealthDocument({ tenantId: user.tenantId, reviewerId: user.id, ...parsed.data });
    const correlationId = crypto.randomUUID();
    postAuditEvent({ eventType: 'health_document.reviewed', actorId: user.id, actorRole: user.role,
      action: 'review_health_document', resourceType: 'health_document', resourceId: record.id,
      outcome: 'success', correlationId, metadata: JSON.stringify({ status: record.status,
        document_type: record.documentType }) }).catch(() => undefined);
    return NextResponse.json({ record: healthDocumentView(record, true) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Document not found or already reviewed.' }, { status: 409 });
  }
}
