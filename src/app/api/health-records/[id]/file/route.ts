import { NextRequest, NextResponse } from 'next/server';

import { currentUser } from '@/services/auth/currentUser';
import { hasActiveConsent } from '@/services/consent/consentStore';
import { readHealthDocumentContent } from '@/services/healthDocuments/healthDocumentStore';
import { postAuditEvent } from '@/services/javaMicroservice';
import { enforceRateLimit } from '@/services/rateLimit';

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const limited = await enforceRateLimit(request, 'health-document-download', 30, 60_000, user.id);
  if (limited) return limited;
  const { id } = await context.params;
  const result = await readHealthDocumentContent(user.tenantId, id);
  if (!result) return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  const owner = result.record.ownerUserId === user.id;
  const clinicalAccess = ['clinician', 'admin'].includes(user.role)
    && await hasActiveConsent(user.tenantId, result.record.ownerUserId, 'health_document_storage_and_review');
  if (!owner && !clinicalAccess) return NextResponse.json({ error: 'Document access denied.' }, { status: 403 });
  const correlationId = crypto.randomUUID();
  postAuditEvent({ eventType: 'health_document.accessed', actorId: user.id, actorRole: user.role,
    action: 'download_health_document', resourceType: 'health_document', resourceId: result.record.id,
    outcome: 'success', correlationId, metadata: JSON.stringify({ owner_access: owner }) }).catch(() => undefined);
  return new NextResponse(result.content, { headers: {
    'Content-Type': result.record.mimeType,
    'Content-Disposition': `attachment; filename="${result.record.originalFilename}"`,
    'Content-Length': String(result.record.sizeBytes), 'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox",
  } });
}

