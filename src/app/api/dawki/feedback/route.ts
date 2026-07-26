import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { currentUser } from '@/services/auth/currentUser';
import { userOwnsJourney } from '@/services/dawkiJourneyStore';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';
import { enforceRateLimit } from '@/services/rateLimit';

const schema = z.object({
  journeyId: z.string().uuid(),
  correlationId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  nextStepClear: z.boolean(),
});

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'dawki-feedback', 10);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid feedback response.' }, { status: 400 });
  if (!await userOwnsJourney(parsed.data.journeyId, user.tenantId, user.id)) {
    return NextResponse.json({ error: 'Journey not found.' }, { status: 404 });
  }
  await recordOperationalEventSafe({
    type: 'patient.feedback.submitted',
    tenantId: user.tenantId,
    service: 'zentro-web',
    workflow: 'fever_intake',
    outcome: 'succeeded',
    correlationId: parsed.data.correlationId,
    subjectRef: parsed.data.journeyId,
    metadata: { rating: parsed.data.rating, next_step_clear: parsed.data.nextStepClear },
  });
  return NextResponse.json({ recorded: true }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
}
