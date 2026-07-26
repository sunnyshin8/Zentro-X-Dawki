import { createHash, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

import { currentUser } from '@/services/auth/currentUser';
import { publicUser } from '@/services/auth/authStore';
import { consentHistory } from '@/services/consent/consentStore';
import { listUserJourneys } from '@/services/dawkiJourneyStore';
import { listOwnerHealthDocuments } from '@/services/healthDocuments/healthDocumentStore';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';
import { listPrivacyRequests } from '@/services/privacy/privacyRequestStore';
import { enforceRateLimit } from '@/services/rateLimit';

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'privacy-export', 3, 60 * 60_000);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const correlationId = randomUUID();
  const [consents, journeys, privacyRequests, healthDocuments] = await Promise.all([
    consentHistory(user.tenantId, user.id),
    listUserJourneys(user.tenantId, user.id),
    listPrivacyRequests(user.tenantId, user.id),
    listOwnerHealthDocuments(user.tenantId, user.id),
  ]);
  const payload = {
    schemaVersion: '1.0',
    policyVersion: 'dawki-data-rights-v1',
    exportedAt: new Date().toISOString(),
    account: publicUser(user),
    consents,
    dawkiJourneys: journeys,
    privacyRequests,
    healthDocuments: healthDocuments.map((record) => ({
      id: record.id, documentType: record.documentType, originalFilename: record.originalFilename,
      reportDate: record.reportDate, mimeType: record.mimeType, sizeBytes: record.sizeBytes,
      sha256: record.sha256, securityStatus: record.securityStatus, status: record.status,
      reviewNote: record.reviewNote, reviewedAt: record.reviewedAt,
      consentPolicyVersion: record.consentPolicyVersion, createdAt: record.createdAt, updatedAt: record.updatedAt,
    })),
    excludedSecrets: ['password hashes', 'password salts', 'OTP hashes', 'session tokens', 'service credentials'],
    scopeNotice: 'This self-service export covers Zentro-managed account, consent, privacy-request, Dawki journey, and health-document metadata. Uploaded binary files remain downloadable individually. Submit an access request for clinic-held Java scheduling, review, telehealth, audit, or legally retained records.',
  };
  const body = JSON.stringify(payload, null, 2);
  const checksum = createHash('sha256').update(body).digest('hex');
  await recordOperationalEventSafe({
    type: 'privacy.export.completed', tenantId: user.tenantId, service: 'zentro-privacy',
    workflow: 'data_rights', outcome: 'succeeded', correlationId,
    metadata: { format: 'json', schema_version: payload.schemaVersion },
  });
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="zentro-data-export-${payload.exportedAt.slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
      'X-Content-SHA256': checksum,
      'X-Correlation-ID': correlationId,
    },
  });
}
