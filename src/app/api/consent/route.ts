import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { currentUser } from '@/services/auth/currentUser';
import { consentHistory, recordConsent } from '@/services/consent/consentStore';
import { enforceRateLimit } from '@/services/rateLimit';

const schema = z.object({
  purpose: z.enum([
    'care_navigation',
    'telehealth',
    'communications',
    'communications_email',
    'communications_sms',
    'communications_whatsapp',
    'health_document_storage_and_review',
  ]),
  policyVersion: z.string().trim().min(1).max(80),
  action: z.enum(['grant', 'withdraw']),
  correlationId: z.string().uuid().optional(),
});

export async function GET(request: NextRequest) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  return NextResponse.json({ records: await consentHistory(user.tenantId, user.id) }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'consent-write', 20);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid consent request.' }, { status: 400 });
  const record = await recordConsent({
    tenantId: user.tenantId, userId: user.id, purpose: parsed.data.purpose,
    policyVersion: parsed.data.policyVersion, status: parsed.data.action === 'grant' ? 'granted' : 'withdrawn',
    correlationId: parsed.data.correlationId,
  });
  return NextResponse.json({ record }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}
