import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { currentUser } from '@/services/auth/currentUser';
import { enforceRateLimit } from '@/services/rateLimit';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';

const schema = z.object({
  event: z.enum(['started', 'abandoned']),
  correlationId: z.string().uuid(),
});

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'dawki-intake-event', 30);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid intake event.' }, { status: 400 });
  await recordOperationalEventSafe({
    type: parsed.data.event === 'started' ? 'journey.intake.started' : 'journey.intake.abandoned',
    tenantId: user.tenantId,
    service: 'zentro-web',
    workflow: 'fever_intake',
    outcome: parsed.data.event === 'started' ? 'started' : 'abandoned',
    correlationId: parsed.data.correlationId,
    subjectRef: `user:${user.id}`,
    metadata: { source: 'dawki_fever_ui' },
  });
  return NextResponse.json({ recorded: true }, { headers: { 'Cache-Control': 'no-store' } });
}
