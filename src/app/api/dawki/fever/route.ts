import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

import { evaluateDawkiFever, DawkiServiceError } from '@/services/dawkiService';
import { createClinicalReview, postAuditEvent } from '@/services/javaMicroservice';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';
import type { DawkiFeverEvaluationRequest, DawkiFeverEvaluationResponse } from '@/types/dawki';
import { currentUser } from '@/services/auth/currentUser';
import { hasActiveConsent, recordConsent } from '@/services/consent/consentStore';
import { persistJourney } from '@/services/dawkiJourneyStore';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';
import { pilotGateForUser, pilotPolicyStatus } from '@/services/pilot/pilotPolicy';
import { containsSensitiveData } from '@/services/chatSafety';
import { beginIdempotentRequest, completeIdempotentRequest } from '@/services/idempotency/idempotencyStore';

const optionalNumber = (minimum: number, maximum: number) =>
  z.preprocess(
    (value) => value === '' || value === null ? undefined : value,
    z.coerce.number().min(minimum).max(maximum).optional(),
  );

const feverRequestSchema = z.object({
  journey_id: z.string().uuid().optional(),
  correlation_id: z.string().uuid().optional(),
  actor_id: z.string().trim().min(1).max(128),
  consent: z.object({
    granted: z.boolean(),
    policy_version: z.string().trim().min(1).max(64),
    purposes: z.array(z.string().trim().min(1)).max(10),
    captured_at: z.string().datetime().optional(),
  }),
  intake: z.object({
    age_years: optionalNumber(0, 130),
    temperature_c: optionalNumber(30, 45),
    temperature_f: optionalNumber(86, 113),
    temperature_method: z.enum(['oral', 'ear', 'forehead', 'armpit', 'rectal', 'unknown']).default('unknown'),
    duration_hours: optionalNumber(0, 24 * 90),
    symptoms: z.array(z.string().trim().min(1).max(100)).max(40).default([]),
    symptom_progression: z.enum(['improving', 'unchanged', 'worsening', 'unknown']).default('unknown'),
    pulse_bpm: optionalNumber(20, 250),
    respiratory_rate: optionalNumber(5, 80),
    systolic_bp: optionalNumber(50, 260),
    diastolic_bp: optionalNumber(20, 180),
    oxygen_saturation: optionalNumber(50, 100),
    pain_score: optionalNumber(0, 10),
    breathing_difficulty: z.boolean().default(false),
    confusion_or_unresponsive: z.boolean().default(false),
    seizure: z.boolean().default(false),
    unable_to_keep_fluids: z.boolean().default(false),
    stiff_neck: z.boolean().default(false),
    non_blanching_rash: z.boolean().default(false),
    pregnant: z.boolean().default(false),
    immunocompromised: z.boolean().default(false),
  }),
});

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'dawki-fever', 10);
  if (limited) return limited;
  const authenticated = await currentUser(request);
  if (!authenticated) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const pilotGate = pilotGateForUser(authenticated);
  if (!pilotGate.allowed) {
    return NextResponse.json({
      error: pilotGate.reason,
      safe_next_step: 'Contact the clinic directly if you need assistance. For an emergency, contact local emergency services.',
    }, { status: pilotGate.status, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } });
  }
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const parsed = feverRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid fever intake.', fields: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }
  if (parsed.data.intake.symptoms.some((symptom) => containsSensitiveData(symptom))) {
    return NextResponse.json({
      error: 'Remove names, email addresses, phone numbers, medical-record numbers, government IDs, and dates of birth from symptom text.',
      fields: { intake: ['Other symptoms must not contain personal identifiers.'] },
    }, { status: 400 });
  }

  const payload = { ...parsed.data, actor_id: authenticated.id } as DawkiFeverEvaluationRequest;
  if (!payload.consent.granted || !payload.consent.purposes.includes('care_navigation')) {
    return NextResponse.json({ error: 'Active care-navigation consent is required.' }, { status: 403 });
  }
  const idempotencyKey = request.headers.get('idempotency-key')?.trim() || payload.correlation_id;
  if (!idempotencyKey || idempotencyKey.length < 16 || idempotencyKey.length > 160) {
    return NextResponse.json({ error: 'A valid Idempotency-Key is required.' }, { status: 400 });
  }
  const idempotency = await beginIdempotentRequest({ tenantId: authenticated.tenantId, key: idempotencyKey,
    operation: 'dawki.fever.evaluate', request: { userId: authenticated.id, payload } });
  if (idempotency.state === 'conflict') return NextResponse.json({ error: 'This Idempotency-Key was already used for a different request.' }, { status: 409 });
  if (idempotency.state === 'in_progress') return NextResponse.json({ error: 'This intake is already being processed.' }, { status: 409, headers: { 'Retry-After': '2' } });
  if (idempotency.state === 'replay') return NextResponse.json(idempotency.body, { status: idempotency.status, headers: { 'Idempotency-Replayed': 'true', 'Cache-Control': 'no-store' } });
  try {
    await recordConsent({
    tenantId: authenticated.tenantId,
    userId: authenticated.id,
    purpose: 'care_navigation',
    policyVersion: payload.consent.policy_version,
    status: 'granted',
    correlationId: payload.correlation_id,
  });
    if (!await hasActiveConsent(authenticated.tenantId, authenticated.id, 'care_navigation')) {
      throw new Error('consent_persistence_failed');
    }
    const result = await evaluateDawkiFever(payload);
    await recordOperationalEventSafe({
      type: result.ml_signal ? 'service.call.completed' : 'service.call.failed',
      tenantId: authenticated.tenantId, service: 'dawki-ml', workflow: result.workflow,
      outcome: result.ml_signal ? 'succeeded' : 'degraded', correlationId: result.correlation_id,
      subjectRef: result.journey_id, errorCode: result.ml_signal ? undefined : 'shadow_signal_unavailable',
      metadata: {
        mode: 'shadow', affects_patient_action: false, ruleset_version: result.ruleset_version,
        protocol_version: result.ruleset_version,
        model_version: result.ml_signal?.model_version || result.immediate_action.model_version,
        decision_version: result.state,
      },
    });
    let auditPersisted = false;

    try {
      await postAuditEvent({
        eventType: result.audit.event_type,
        actorId: result.audit.actor_id,
        actorRole: result.audit.actor_role,
        action: result.audit.action,
        resourceType: result.audit.resource_type,
        resourceId: result.audit.resource_id,
        outcome: result.audit.outcome,
        correlationId: result.audit.correlation_id,
        metadata: JSON.stringify(result.audit.metadata),
      });
      auditPersisted = true;
      await recordOperationalEventSafe({
        type: 'audit.recorded', tenantId: authenticated.tenantId, service: 'java-audit',
        workflow: result.workflow, outcome: 'succeeded', correlationId: result.correlation_id,
        subjectRef: result.journey_id, metadata: {
          audit_event_type: result.audit.event_type, ruleset_version: result.ruleset_version,
          protocol_version: result.ruleset_version,
          model_version: result.ml_signal?.model_version || result.immediate_action.model_version,
          knowledge_source_version: 'not_applicable', actor_version: 'signed-session-v1',
          decision_version: result.state,
        },
      });
    } catch (error) {
      safeLog('warn', 'dawki_audit_degraded', {
        correlation_id: result.correlation_id,
        error_code: errorCode(error),
      });
      await recordOperationalEventSafe({
        type: 'audit.failed', tenantId: authenticated.tenantId, service: 'java-audit',
        workflow: result.workflow, outcome: 'failed', correlationId: result.correlation_id,
        subjectRef: result.journey_id, errorCode: errorCode(error), metadata: {},
      });
    }

    const needsClinicalReview = result.actions.some((action) =>
      action.action === 'queue_clinician_review' || action.action === 'alert_clinical_team'
    );
    let operationalAction: DawkiFeverEvaluationResponse['operational_action'] = {
      type: 'none',
      persisted: true,
    };

    if (needsClinicalReview) {
      try {
        const review = await createClinicalReview({
          journeyId: result.journey_id,
          correlationId: result.correlation_id,
          patientId: payload.actor_id,
          priority: result.risk === 'emergency' ? 'EMERGENCY' : 'URGENT',
          reason: result.matched_rules.map((match) => match.reason).join(' ') || 'Dawki requested clinical review.',
          rulesetVersion: result.ruleset_version,
          originalRecommendation: JSON.stringify({
            risk: result.risk,
            state: result.state,
            actions: result.actions.map((action) => action.action),
            matchedRuleIds: result.matched_rules.map((match) => match.rule_id),
            rulesetVersion: result.ruleset_version,
          }),
          metadata: JSON.stringify({
            workflow: result.workflow,
            risk: result.risk,
            rule_ids: result.matched_rules.map((match) => match.rule_id),
          }),
          actorId: 'dawki-system',
        });
        operationalAction = {
          type: 'clinical_review',
          persisted: true,
          review_id: review.reviewId,
          priority: review.priority,
          status: review.status,
        };
        await recordOperationalEventSafe({
          type: 'clinical.review.created', tenantId: authenticated.tenantId, service: 'java-workflow',
          workflow: result.workflow, outcome: 'succeeded', correlationId: result.correlation_id,
          subjectRef: review.reviewId, metadata: { priority: review.priority, ruleset_version: result.ruleset_version,
            protocol_version: result.ruleset_version, decision_version: result.state },
        });
      } catch (error) {
        safeLog('error', 'dawki_clinical_review_degraded', {
          correlation_id: result.correlation_id,
          risk: result.risk,
          error_code: errorCode(error),
        });
        operationalAction = {
          type: 'clinical_review',
          persisted: false,
          priority: result.risk === 'emergency' ? 'EMERGENCY' : 'URGENT',
        };
      }
    }

    await persistJourney({
      id: result.journey_id,
      tenantId: authenticated.tenantId,
      userId: authenticated.id,
      workflow: result.workflow,
      state: result.state,
      risk: result.risk,
      rulesetVersion: result.ruleset_version,
      correlationId: result.correlation_id,
      context: {
        matched_rule_ids: result.matched_rules.map((rule) => rule.rule_id),
        operational_action_type: operationalAction.type,
        operational_action_persisted: operationalAction.persisted,
        audit_persisted: auditPersisted,
      },
    });
    await recordOperationalEventSafe({
      type: 'journey.intake.completed', tenantId: authenticated.tenantId, service: 'dawki-workflow',
      workflow: result.workflow, outcome: 'succeeded', correlationId: result.correlation_id,
      subjectRef: result.journey_id, metadata: { state: result.state, risk: result.risk,
        ruleset_version: result.ruleset_version, protocol_version: result.ruleset_version,
        model_version: result.ml_signal?.model_version || result.immediate_action.model_version,
        knowledge_source_version: 'not_applicable', actor_version: 'signed-session-v1',
        decision_version: result.state },
    });

    const responseBody = { ...result, audit_persisted: auditPersisted, operational_action: operationalAction };
    await completeIdempotentRequest({ tenantId: authenticated.tenantId, key: idempotencyKey,
      operation: 'dawki.fever.evaluate', requestHash: idempotency.requestHash, status: 200, body: responseBody });
    return NextResponse.json(
      responseBody,
      {
        headers: {
          'Cache-Control': 'no-store',
          'X-Correlation-ID': result.correlation_id,
          'X-Dawki-Ruleset': result.ruleset_version,
          'X-Dawki-Audit': auditPersisted ? 'recorded' : 'degraded',
          'X-Dawki-Deployment-Mode': pilotPolicyStatus().mode,
        },
      },
    );
  } catch (error) {
    const status = error instanceof DawkiServiceError ? error.status : 503;
    safeLog('warn', 'dawki_evaluation_unavailable', {
      correlation_id: payload.correlation_id,
      error_code: errorCode(error),
    });
    await recordOperationalEventSafe({
      type: 'journey.intake.completed', tenantId: authenticated.tenantId, service: 'dawki-workflow',
      workflow: 'fever_intake', outcome: 'failed', correlationId: payload.correlation_id || randomUUID(),
      subjectRef: `user:${authenticated.id}`, errorCode: errorCode(error), metadata: {},
    });
    const failureBody = {
        error: status === 504
          ? 'Dawki did not respond in time. No result was produced.'
          : 'Dawki could not safely evaluate this intake. No result was produced.',
        safe_next_step: 'Contact the clinic directly if you are concerned. For an emergency, contact local emergency services.',
      };
    await completeIdempotentRequest({ tenantId: authenticated.tenantId, key: idempotencyKey,
      operation: 'dawki.fever.evaluate', requestHash: idempotency.requestHash, status, body: failureBody });
    return NextResponse.json(
      failureBody,
      { status, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } },
    );
  }
}
