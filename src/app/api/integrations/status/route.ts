import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/services/auth/currentUser';
import { partnerIntegrationStatuses, partnerKinds, probePartner } from '@/services/integrations/partnerGateway';
import { enforceRateLimit } from '@/services/rateLimit';

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'integration-status', 30);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  if (!['clinician', 'admin'].includes(user.role)) return NextResponse.json({ error: 'Clinical operations access required.' }, { status: 403 });
  const shouldProbe = new URL(request.url).searchParams.get('probe') === 'true';
  const probes = shouldProbe ? await Promise.all(partnerKinds.map(probePartner)) : undefined;
  return NextResponse.json({ integrations: partnerIntegrationStatuses(), probes, generatedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
}
