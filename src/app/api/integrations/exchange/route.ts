import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { currentUser } from '@/services/auth/currentUser';
import { exchangeFhirBundle, partnerKinds } from '@/services/integrations/partnerGateway';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';

const schema = z.object({ kind: z.enum(partnerKinds), bundle: z.record(z.string(), z.unknown()) }).strict();

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'integration-exchange', 10);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  if (user.role !== 'admin') return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'A supported partner and valid FHIR Bundle are required.' }, { status: 400 });
  const correlationId = request.headers.get('x-correlation-id') || crypto.randomUUID();
  try {
    const result = await exchangeFhirBundle(parsed.data.kind, parsed.data.bundle, correlationId);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const code = error instanceof Error ? error.message : 'exchange_failed';
    safeLog('warn', 'partner_exchange_failed', { service: parsed.data.kind, correlation_id: correlationId, error_code: errorCode(error) });
    const disabled = code === 'integration_disabled' || code === 'integration_misconfigured';
    return NextResponse.json({ error: disabled ? 'This partner integration is not approved and configured.' : 'Partner exchange failed.', correlationId }, { status: disabled ? 503 : 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
