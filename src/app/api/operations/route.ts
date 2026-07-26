import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { currentUser } from '@/services/auth/currentUser';
import { fetchClinicalReviews, fetchJavaAppointments, type JavaAppointment, type JavaClinicalReview } from '@/services/javaMicroservice';
import { analyzeOperationalState, executeBoundedOperationalAction } from '@/services/operations/operationalIntelligence';
import { listOperationalEvents } from '@/services/operations/operationalEventStore';
import { listOperationalActions } from '@/services/operations/operationalActionStore';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';
import { reliableFetch } from '@/services/reliableFetch';

const actionSchema = z.object({
  alertId: z.string().trim().min(10).max(64),
  action: z.enum(['retry', 'route_support', 'alert_clinician', 'alert_operations']),
  reason: z.string().trim().min(5).max(500),
});

async function operationalSnapshot(tenantId: string, windowMinutes: number) {
  const since = new Date(Date.now() - windowMinutes * 60_000);
  const events = await listOperationalEvents(tenantId, since);
  const recentActions = await listOperationalActions(tenantId, 50);
  let reviews: JavaClinicalReview[] = [];
  let appointments: JavaAppointment[] = [];
  let reviewSource: 'available' | 'degraded' = 'available';
  let appointmentSource: 'available' | 'degraded' = 'available';
  const retrievalUrl = process.env.BACKEND_URL?.replace(/\/$/, '');
  const [reviewResult, appointmentResult, retrievalResult] = await Promise.allSettled([
    fetchClinicalReviews('all', 500),
    fetchJavaAppointments('all', 500),
    retrievalUrl
      ? reliableFetch(`${retrievalUrl}/health`, { service: 'retrieval-service', timeoutMs: 1_000, retries: 0, method: 'GET' })
      : Promise.resolve(null),
  ]);
  if (reviewResult.status === 'fulfilled') reviews = reviewResult.value;
  else {
    reviewSource = 'degraded';
    safeLog('warn', 'operations_review_source_degraded', { error_code: errorCode(reviewResult.reason) });
  }
  if (appointmentResult.status === 'fulfilled') {
    const resolved = appointmentResult.value as { appointments?: JavaAppointment[] };
    appointments = resolved.appointments || [];
  } else {
    appointmentSource = 'degraded';
    safeLog('warn', 'operations_appointment_source_degraded', { error_code: errorCode(appointmentResult.reason) });
  }
  const retrievalSource = !retrievalUrl ? 'not_configured'
    : retrievalResult.status === 'fulfilled' && retrievalResult.value?.ok ? 'available' : 'degraded';
  const analysis = analyzeOperationalState(events, reviews, new Date(), windowMinutes, appointments);
  return {
    ...analysis,
    recentActions: recentActions.map(({ actorId, subjectRef, ...action }) => {
      void actorId;
      void subjectRef;
      return action;
    }),
    reviewSource,
    appointmentSource,
    retrievalSource,
    policy: {
      version: 'dawki-operations-v1',
      windowMinutes,
      note: 'Operational actions never diagnose, prescribe, or override deterministic emergency routing.',
    },
    recentEvents: events.slice(0, 50).map(({ subjectRef, metadata, ...event }) => {
      void subjectRef;
      return {
        ...event,
        metadata: Object.fromEntries(Object.entries(metadata).filter(([key]) => key !== 'actor_id')),
      };
    }),
    generatedAt: new Date().toISOString(),
  };
}

function permitted(user: Awaited<ReturnType<typeof currentUser>>) {
  const allowedEmail = (process.env.DEMO_CLINICIAN_EMAIL || 'hemalrtntest@gmail.com').toLowerCase();
  return Boolean(user && ['clinician', 'admin'].includes(user.role) && user.email.toLowerCase() === allowedEmail);
}

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'operational-intelligence-read', 60);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!permitted(user) || !user) return NextResponse.json({ error: 'Operations access required.' }, { status: 403 });
  const windowMinutes = Math.min(Math.max(Number(new URL(request.url).searchParams.get('window') || 60), 15), 1_440);
  return NextResponse.json(await operationalSnapshot(user.tenantId, windowMinutes), {
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function PATCH(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'operational-intelligence-action', 20);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!permitted(user) || !user) return NextResponse.json({ error: 'Operations access required.' }, { status: 403 });
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'A valid action and operator reason are required.' }, { status: 400 });
  const snapshot = await operationalSnapshot(user.tenantId, 1_440);
  const alert = snapshot.alerts.find((candidate) => candidate.id === parsed.data.alertId);
  if (!alert) return NextResponse.json({ error: 'Operational alert is no longer active.' }, { status: 409 });
  if (alert.recommendedAction !== parsed.data.action) {
    return NextResponse.json({ error: 'Requested action is outside this alert’s bounded policy.' }, { status: 400 });
  }
  const action = await executeBoundedOperationalAction({
    ...parsed.data,
    tenantId: user.tenantId,
    actorId: user.id,
    correlationId: alert.correlationId,
    subjectRef: alert.subjectRef,
  });
  return NextResponse.json({ action }, { headers: { 'Cache-Control': 'no-store' } });
}
