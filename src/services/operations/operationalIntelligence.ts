import 'server-only';

import { createHash, randomUUID } from 'node:crypto';

import type { JavaAppointment, JavaClinicalReview } from '@/services/javaMicroservice';
import { recordOperationalEvent } from '@/services/operations/operationalEventStore';
import { createOperationalAction } from '@/services/operations/operationalActionStore';
import type {
  OperationalActionType,
  OperationalAlert,
  OperationalEvent,
  OperationalSLIs,
} from '@/types/operational';

export const OPERATIONAL_POLICY_VERSION = 'dawki-operations-v1';
export const DEFAULT_URGENT_SLA_MINUTES = Number(process.env.DAWKI_URGENT_REVIEW_SLA_MINUTES || 15);
export const DEFAULT_EMERGENCY_SLA_MINUTES = Number(process.env.DAWKI_EMERGENCY_REVIEW_SLA_MINUTES || 5);
const ABANDONED_INTAKE_MINUTES = Number(process.env.DAWKI_INTAKE_ABANDONED_MINUTES || 15);

function alertId(...values: string[]) {
  return createHash('sha256').update(values.join('|')).digest('hex').slice(0, 20);
}

function percent(numerator: number, denominator: number) {
  return denominator ? Math.round((numerator / denominator) * 10_000) / 100 : null;
}

function p95(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
}

function hasLaterEvent(events: OperationalEvent[], event: OperationalEvent, types: string[]) {
  return events.some((candidate) =>
    candidate.correlationId === event.correlationId
    && types.includes(candidate.type)
    && candidate.occurredAt >= event.occurredAt,
  );
}

export function analyzeOperationalState(
  events: OperationalEvent[],
  reviews: JavaClinicalReview[],
  now = new Date(),
  windowMinutes = 60,
  appointments: JavaAppointment[] = [],
) {
  const alerts: OperationalAlert[] = [];
  const bookingFailures = events.filter((event) => event.type === 'appointment.booking.failed');
  const bookingGroups = new Map<string, OperationalEvent[]>();
  for (const event of bookingFailures) {
    const key = event.subjectRef || event.correlationId;
    bookingGroups.set(key, [...(bookingGroups.get(key) || []), event]);
  }
  for (const [key, failures] of bookingGroups) {
    const latest = failures.sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))[0];
    alerts.push({
      id: alertId('booking', key),
      severity: failures.length >= 2 ? 'critical' : 'warning',
      category: 'booking_failure',
      title: failures.length >= 2 ? 'Repeated appointment booking failure' : 'Appointment booking failed',
      detail: `${failures.length} failed attempt${failures.length === 1 ? '' : 's'} in the analysis window.`,
      correlationId: latest.correlationId,
      subjectRef: latest.subjectRef,
      detectedAt: now.toISOString(),
      recommendedAction: failures.length >= 2 ? 'route_support' : 'retry',
    });
  }

  const abandonedBefore = now.getTime() - ABANDONED_INTAKE_MINUTES * 60_000;
  for (const event of events.filter((candidate) => candidate.type === 'journey.intake.abandoned')) {
    alerts.push({
      id: alertId('abandoned', event.correlationId), severity: 'warning', category: 'abandoned_intake',
      title: 'Intake journey was abandoned', detail: 'The patient left the intake before a completed evaluation was recorded.',
      correlationId: event.correlationId, subjectRef: event.subjectRef, detectedAt: now.toISOString(),
      recommendedAction: 'route_support',
    });
  }
  for (const event of events.filter((candidate) => candidate.type === 'journey.intake.started')) {
    if (new Date(event.occurredAt).getTime() > abandonedBefore) continue;
    if (hasLaterEvent(events, event, ['journey.intake.completed', 'journey.intake.abandoned'])) continue;
    alerts.push({
      id: alertId('abandoned', event.correlationId),
      severity: 'warning',
      category: 'abandoned_intake',
      title: 'Intake journey appears abandoned',
      detail: `No completion event arrived within ${ABANDONED_INTAKE_MINUTES} minutes.`,
      correlationId: event.correlationId,
      subjectRef: event.subjectRef,
      detectedAt: now.toISOString(),
      recommendedAction: 'route_support',
    });
  }

  for (const event of events.filter((candidate) => candidate.type === 'journey.followup.due')) {
    if (new Date(event.occurredAt) > now) continue;
    if (hasLaterEvent(events, event, ['journey.followup.completed'])) continue;
    alerts.push({
      id: alertId('followup', event.subjectRef || event.correlationId),
      severity: 'warning',
      category: 'missed_followup',
      title: 'Follow-up is overdue',
      detail: 'The expected follow-up completion event has not been recorded.',
      correlationId: event.correlationId,
      subjectRef: event.subjectRef,
      detectedAt: now.toISOString(),
      recommendedAction: 'route_support',
    });
  }

  for (const appointment of appointments) {
    if (!appointment.type.toLowerCase().includes('follow')) continue;
    if (['COMPLETED', 'CANCELLED', 'CANCELED'].includes(appointment.status.toUpperCase())) continue;
    const scheduledAt = new Date(`${appointment.date}T${appointment.time}:00`);
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt >= now) continue;
    alerts.push({
      id: alertId('followup', appointment.appointmentId), severity: 'warning', category: 'missed_followup',
      title: 'Scheduled follow-up appears missed',
      detail: `Follow-up remained ${appointment.status.toLowerCase()} after its scheduled time.`,
      subjectRef: appointment.appointmentId, detectedAt: now.toISOString(), recommendedAction: 'route_support',
    });
  }

  for (const review of reviews.filter((candidate) => candidate.status === 'OPEN')) {
    const slaMinutes = review.priority === 'EMERGENCY' ? DEFAULT_EMERGENCY_SLA_MINUTES : DEFAULT_URGENT_SLA_MINUTES;
    const ageMinutes = (now.getTime() - new Date(review.createdAt).getTime()) / 60_000;
    if (ageMinutes <= slaMinutes) continue;
    alerts.push({
      id: alertId('sla', review.reviewId),
      severity: review.priority === 'EMERGENCY' ? 'critical' : 'warning',
      category: 'sla_breach',
      title: `${review.priority.toLowerCase()} review breached acknowledgement SLA`,
      detail: `Open for ${Math.floor(ageMinutes)} minutes; configured SLA is ${slaMinutes} minutes.`,
      correlationId: review.correlationId,
      subjectRef: review.reviewId,
      detectedAt: now.toISOString(),
      recommendedAction: 'alert_clinician',
    });
  }

  const serviceFailures = events.filter((event) => event.type === 'service.call.failed' || event.type === 'service.circuit.open');
  const failuresByService = new Map<string, OperationalEvent[]>();
  for (const event of serviceFailures) {
    failuresByService.set(event.service, [...(failuresByService.get(event.service) || []), event]);
  }
  for (const [service, failures] of failuresByService) {
    if (failures.length < 2) continue;
    alerts.push({
      id: alertId('service', service),
      severity: failures.some((event) => event.type === 'service.circuit.open') ? 'critical' : 'warning',
      category: 'service_health',
      title: `${service} is affecting patient workflows`,
      detail: `${failures.length} failed calls or open-circuit events are correlated in this window.`,
      correlationId: failures[0].correlationId,
      detectedAt: now.toISOString(),
      recommendedAction: 'alert_operations',
    });
  }

  const serviceCompleted = events.filter((event) => event.type === 'service.call.completed');
  const serviceFailed = events.filter((event) => event.type === 'service.call.failed');
  const journeyStarted = events.filter((event) => event.type === 'journey.intake.started');
  const journeyCompleted = events.filter((event) => event.type === 'journey.intake.completed');
  const journeyAbandoned = events.filter((event) => event.type === 'journey.intake.abandoned');
  const bookingStarted = events.filter((event) =>
    event.type === 'appointment.booking.started' || event.type === 'appointment.booking.retry',
  );
  const bookingCompleted = events.filter((event) => event.type === 'appointment.booking.completed');
  const evaluations = journeyCompleted.length;
  const audits = events.filter((event) => event.type === 'audit.recorded').length;
  const acknowledgedReviews = reviews.filter((review) => review.status !== 'OPEN');
  const resolvedReviews = reviews.filter((review) => review.status === 'RESOLVED');
  const latestFeedbackByJourney = new Map<string, OperationalEvent>();
  for (const event of events.filter((candidate) => candidate.type === 'patient.feedback.submitted')) {
    const key = event.subjectRef || event.correlationId;
    const current = latestFeedbackByJourney.get(key);
    if (!current || current.occurredAt < event.occurredAt) latestFeedbackByJourney.set(key, event);
  }
  const feedbackRatings = [...latestFeedbackByJourney.values()]
    .map((event) => event.metadata.rating)
    .filter((rating): rating is number => typeof rating === 'number' && rating >= 1 && rating <= 5);
  const withinSla = acknowledgedReviews.filter((review) => {
    const sla = review.priority === 'EMERGENCY' ? DEFAULT_EMERGENCY_SLA_MINUTES : DEFAULT_URGENT_SLA_MINUTES;
    return new Date(review.updatedAt).getTime() - new Date(review.createdAt).getTime() <= sla * 60_000;
  });
  const slis: OperationalSLIs = {
    windowMinutes,
    serviceAvailabilityPercent: percent(serviceCompleted.length, serviceCompleted.length + serviceFailed.length),
    serviceLatencyP95Ms: p95(serviceCompleted.map((event) => event.latencyMs).filter((value): value is number => value !== undefined)),
    journeyCompletionPercent: percent(journeyCompleted.length, journeyStarted.length),
    bookingCompletionPercent: percent(bookingCompleted.length, bookingStarted.length),
    escalationRatePercent: percent(reviews.length, evaluations),
    abandonmentRatePercent: percent(journeyAbandoned.length, journeyStarted.length),
    escalationWithinSlaPercent: percent(withinSla.length, acknowledgedReviews.length),
    highRiskReviewCoveragePercent: percent(acknowledgedReviews.length, reviews.length),
    resolutionTimeP95Minutes: p95(resolvedReviews.map((review) =>
      Math.round(((new Date(review.updatedAt).getTime() - new Date(review.createdAt).getTime()) / 60_000) * 10) / 10,
    )),
    averageSatisfaction: feedbackRatings.length
      ? Math.round((feedbackRatings.reduce((total, rating) => total + rating, 0) / feedbackRatings.length) * 10) / 10
      : null,
    auditCoveragePercent: percent(audits, evaluations),
    counts: {
      serviceCalls: serviceCompleted.length + serviceFailed.length,
      journeysStarted: journeyStarted.length,
      bookingsStarted: bookingStarted.length,
      highRiskJourneys: reviews.length,
      reviews: reviews.length,
      evaluations,
      feedbackResponses: feedbackRatings.length,
    },
  };
  const uniqueAlerts = [...new Map(alerts.map((alert) => [alert.id, alert])).values()];
  return { alerts: uniqueAlerts.sort((left, right) => left.severity === 'critical' ? -1 : right.severity === 'critical' ? 1 : 0), slis };
}

export async function executeBoundedOperationalAction(input: {
  action: OperationalActionType;
  alertId: string;
  tenantId: string;
  actorId: string;
  correlationId?: string;
  subjectRef?: string;
  reason: string;
}) {
  const correlationId = input.correlationId || randomUUID();
  const destinationQueue = {
    retry: 'scheduling',
    route_support: 'support',
    alert_clinician: 'clinical',
    alert_operations: 'operations',
  }[input.action] as 'scheduling' | 'support' | 'clinical' | 'operations';
  const queuedAction = await createOperationalAction({
    tenantId: input.tenantId, alertId: input.alertId, action: input.action, destinationQueue,
    reason: input.reason, actorId: input.actorId, correlationId, subjectRef: input.subjectRef,
    policyVersion: OPERATIONAL_POLICY_VERSION,
  });
  const event = await recordOperationalEvent({
    type: 'operational.action.completed',
    tenantId: input.tenantId,
    service: 'zentro-operations',
    workflow: 'operational_intelligence',
    outcome: 'succeeded',
    correlationId,
    subjectRef: input.subjectRef,
    metadata: {
      action: input.action,
      alert_id: input.alertId,
      actor_id: input.actorId,
      reason: input.reason,
      execution_boundary: input.action === 'retry' ? 'safe_retry_queued_no_clinical_payload_replayed' : 'internal_queue_item_created',
      destination_queue: destinationQueue,
      operational_action_id: queuedAction.id,
      policy_version: OPERATIONAL_POLICY_VERSION,
    },
  });
  return {
    actionId: queuedAction.id,
    eventId: event.id,
    status: queuedAction.status,
    action: input.action,
    destinationQueue,
    boundary: event.metadata.execution_boundary,
    message: input.action === 'retry'
      ? 'A safe retry request was queued for scheduling. Clinical or booking payloads were not replayed automatically to prevent duplication.'
      : `The operational action was placed in the ${destinationQueue} queue.`,
  };
}
