export type OperationalEventType =
  | 'journey.intake.started'
  | 'journey.intake.completed'
  | 'journey.intake.abandoned'
  | 'journey.followup.due'
  | 'journey.followup.completed'
  | 'patient.feedback.submitted'
  | 'privacy.request.created'
  | 'privacy.export.completed'
  | 'appointment.booking.started'
  | 'appointment.booking.completed'
  | 'appointment.booking.failed'
  | 'appointment.booking.retry'
  | 'clinical.review.created'
  | 'clinical.review.acknowledged'
  | 'clinical.review.resolved'
  | 'audit.recorded'
  | 'audit.failed'
  | 'service.call.started'
  | 'service.call.completed'
  | 'service.call.failed'
  | 'service.call.retry'
  | 'service.circuit.open'
  | 'operational.action.requested'
  | 'operational.action.completed'
  | 'operational.action.failed';

export type OperationalOutcome = 'started' | 'succeeded' | 'failed' | 'degraded' | 'abandoned';

export interface OperationalEvent {
  id: string;
  schemaVersion: '1.0';
  type: OperationalEventType;
  occurredAt: string;
  tenantId: string;
  service: string;
  workflow?: string;
  outcome: OperationalOutcome;
  correlationId: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  subjectRef?: string;
  attempt?: number;
  latencyMs?: number;
  errorCode?: string;
  metadata: Record<string, string | number | boolean | null>;
}

export type OperationalActionType = 'retry' | 'route_support' | 'alert_clinician' | 'alert_operations';

export interface OperationalAlert {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  category: 'booking_failure' | 'abandoned_intake' | 'missed_followup' | 'sla_breach' | 'service_health';
  title: string;
  detail: string;
  correlationId?: string;
  subjectRef?: string;
  detectedAt: string;
  recommendedAction: OperationalActionType;
}

export interface OperationalSLIs {
  windowMinutes: number;
  serviceAvailabilityPercent: number | null;
  serviceLatencyP95Ms: number | null;
  journeyCompletionPercent: number | null;
  bookingCompletionPercent: number | null;
  escalationRatePercent: number | null;
  abandonmentRatePercent: number | null;
  escalationWithinSlaPercent: number | null;
  highRiskReviewCoveragePercent: number | null;
  resolutionTimeP95Minutes: number | null;
  averageSatisfaction: number | null;
  auditCoveragePercent: number | null;
  counts: {
    serviceCalls: number;
    journeysStarted: number;
    bookingsStarted: number;
    highRiskJourneys: number;
    reviews: number;
    evaluations: number;
    feedbackResponses: number;
  };
}
