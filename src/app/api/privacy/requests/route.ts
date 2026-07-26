import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { currentUser } from '@/services/auth/currentUser';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';
import { createPrivacyRequest, listPrivacyRequests } from '@/services/privacy/privacyRequestStore';
import { enforceRateLimit } from '@/services/rateLimit';

const schema = z.object({
  requestType: z.enum(['access', 'correction', 'erasure']),
  policyVersion: z.literal('dawki-data-rights-v1'),
}).strict();

export async function GET(request: NextRequest) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  return NextResponse.json({ requests: await listPrivacyRequests(user.tenantId, user.id) }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'privacy-request-create', 5, 60 * 60_000);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid privacy request.' }, { status: 400 });
  const existing = await listPrivacyRequests(user.tenantId, user.id);
  const duplicate = existing.some((record) =>
    record.requestType === parsed.data.requestType
    && !['COMPLETED', 'PARTIALLY_COMPLETED', 'REJECTED'].includes(record.status),
  );
  if (duplicate) return NextResponse.json({ error: 'An open request of this type already exists.' }, { status: 409 });
  const record = await createPrivacyRequest({ tenantId: user.tenantId, userId: user.id, ...parsed.data });
  await recordOperationalEventSafe({
    type: 'privacy.request.created', tenantId: user.tenantId, service: 'zentro-privacy',
    workflow: 'data_rights', outcome: 'succeeded', correlationId: record.id,
    subjectRef: record.id, metadata: { request_type: record.requestType, status: record.status },
  });
  return NextResponse.json({ request: record }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}
