import assert from 'node:assert/strict';
import { createTestSession } from './auth-test-session.mjs';

const appUrl = process.env.DAWKI_CONTRACT_APP_URL || 'http://localhost:3000';
const runId = crypto.randomUUID();
const createdReviewIds = [];
let createdAppointmentId;
let authSession;
let evaluationSequence = 0;

async function request(path, init = {}, expectedStatus = 200) {
  const response = await fetch(`${appUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(authSession ? { Cookie: authSession.cookie } : {}),
      ...(init.headers || {}),
    },
  });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`${path} returned non-JSON (${response.status}): ${text.slice(0, 300)}`);
  }
  assert.equal(response.status, expectedStatus, `${path}: ${JSON.stringify(body)}`);
  return { response, body };
}

function feverPayload(intake) {
  return {
    actor_id: `contract-patient-${runId}`,
    consent: {
      granted: true,
      policy_version: 'contract-test-1',
      purposes: ['care_navigation'],
    },
    intake: {
      age_years: 30,
      temperature_c: 38,
      duration_hours: 12,
      symptoms: ['fever'],
      breathing_difficulty: false,
      confusion_or_unresponsive: false,
      seizure: false,
      unable_to_keep_fluids: false,
      stiff_neck: false,
      non_blanching_rash: false,
      pregnant: false,
      immunocompromised: false,
      ...intake,
    },
  };
}

async function evaluate(payload) {
  return request('/api/dawki/fever', {
    method: 'POST',
    headers: {
      'Idempotency-Key': `contract-${runId}-${++evaluationSequence}`,
    },
    body: JSON.stringify(payload),
  });
}

async function closeReview(reviewId) {
  await request('/api/dawki/reviews', {
    method: 'PATCH',
    body: JSON.stringify({
      reviewId,
      status: 'ACKNOWLEDGED',
      assignedTo: 'contract-test-clinician',
      actorId: 'contract-test-clinician',
    }),
  });
  const { body } = await request('/api/dawki/reviews', {
    method: 'PATCH',
    body: JSON.stringify({
      reviewId,
      status: 'RESOLVED',
      resolution: 'Automated contract test completed; no real patient.',
      actorId: 'contract-test-clinician',
    }),
  });
  assert.equal(body.review.status, 'RESOLVED');
}

async function run() {
  authSession = await createTestSession(appUrl, 'clinician');
  const invalid = await request('/api/dawki/fever', {
    method: 'POST',
    body: JSON.stringify({ actor_id: '' }),
  }, 400);
  assert.equal(invalid.body.error, 'Invalid fever intake.');

  const routine = await evaluate(feverPayload({}));
  assert.equal(routine.body.risk, 'routine');
  assert.equal(routine.body.state, 'action_ready');
  assert.ok(routine.body.actions.some((action) => action.action === 'offer_appointment'));
  assert.equal(routine.body.operational_action.type, 'none');
  assert.match(routine.response.headers.get('x-dawki-ruleset') || '', /^fever-prototype-/);

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const appointment = await request('/api/clinician/appointments', {
    method: 'POST',
    body: JSON.stringify({
      patientId: `contract-patient-${runId}`,
      patientName: 'Contract Test Patient',
      patientAge: 30,
      patientGender: 'Unspecified',
      patientCity: 'Test Clinic',
      feverActive: true,
      feverType: 'Contract test only',
      date: tomorrow,
      time: '10:30',
      type: 'Dawki fever follow-up',
      clinician: 'Contract Test Clinician',
      department: 'General Medicine',
      notes: `Automated contract test ${runId}; no real patient.`,
      actorId: `contract-patient-${runId}`,
    }),
  }, 201);
  assert.equal(appointment.body.source, 'java-scheduling-service');
  assert.match(appointment.body.appointment.appointmentId, /^APT-/);
  createdAppointmentId = appointment.body.appointment.appointmentId;

  const urgent = await evaluate(feverPayload({ stiff_neck: true }));
  assert.equal(urgent.body.risk, 'urgent');
  assert.equal(urgent.body.operational_action.type, 'clinical_review');
  assert.equal(urgent.body.operational_action.persisted, true);
  assert.equal(urgent.body.operational_action.priority, 'URGENT');
  createdReviewIds.push(urgent.body.operational_action.review_id);

  const emergency = await evaluate(feverPayload({ breathing_difficulty: true }));
  assert.equal(emergency.body.risk, 'emergency');
  assert.ok(emergency.body.actions.some((action) => action.action === 'show_emergency_instructions'));
  assert.equal(emergency.body.operational_action.persisted, true);
  assert.equal(emergency.body.operational_action.priority, 'EMERGENCY');
  createdReviewIds.push(emergency.body.operational_action.review_id);

  const queue = await request('/api/dawki/reviews?status=OPEN&limit=500');
  const openIds = new Set(queue.body.reviews.map((review) => review.reviewId));
  createdReviewIds.forEach((reviewId) => assert.ok(openIds.has(reviewId), `${reviewId} missing from OPEN queue`));

  for (const reviewId of createdReviewIds) await closeReview(reviewId);

  await request('/api/clinician/appointments', {
    method: 'PATCH',
    body: JSON.stringify({
      appointmentId: createdAppointmentId,
      reason: 'Automated contract test cleanup',
      actorId: 'contract-test-system',
    }),
  });

  console.log('Dawki contracts passed: validation, routine booking, urgent queue, emergency queue, and legal review transitions.');
}

run().finally(async () => authSession?.cleanup()).catch(async (error) => {
  console.error(error);
  console.error(`Contract run ${runId} failed. Created review IDs: ${createdReviewIds.join(', ') || 'none'}; appointment: ${createdAppointmentId || 'none'}`);
  process.exitCode = 1;
});
