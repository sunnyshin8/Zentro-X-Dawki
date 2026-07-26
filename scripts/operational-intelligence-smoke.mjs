import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { createExistingTestSession } from './auth-test-session.mjs';

const appUrl = process.env.OPERATIONS_TEST_APP_URL || 'http://localhost:3000';
const eventFile = path.join(process.cwd(), 'data', 'operations', 'events.json');
const actionFile = path.join(process.cwd(), 'data', 'operations', 'actions.json');
const testDatabaseUrl = process.env.AUTH_TEST_DATABASE_URL;
const marker = `ops-smoke-${randomUUID()}`;

function event(type, occurredAt, overrides = {}) {
  return {
    id: randomUUID(), schemaVersion: '1.0', type, occurredAt, tenantId: overrides.tenantId,
    service: overrides.service || 'smoke-service', workflow: 'fever_intake',
    outcome: overrides.outcome || 'failed', correlationId: overrides.correlationId || marker,
    traceId: randomBytes(16).toString('hex'), spanId: randomBytes(8).toString('hex'),
    subjectRef: overrides.subjectRef, latencyMs: overrides.latencyMs,
    errorCode: overrides.errorCode, metadata: { smoke_marker: marker, ...(overrides.metadata || {}) },
  };
}

async function readEvents() {
  try { return JSON.parse(await readFile(eventFile, 'utf8')); }
  catch (error) { if (error?.code === 'ENOENT') return []; throw error; }
}

async function writeEvents(events) {
  await mkdir(path.dirname(eventFile), { recursive: true });
  const temporary = `${eventFile}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(events, null, 2), { mode: 0o600 });
  await rename(temporary, eventFile);
}

async function appendEvents(events) {
  if (!testDatabaseUrl) {
    await writeEvents([...(await readEvents()), ...events]);
    return;
  }
  const pool = new pg.Pool({ connectionString: testDatabaseUrl });
  try {
    for (const item of events) {
      await pool.query(
        `INSERT INTO operational_events
         (id,schema_version,event_type,occurred_at,tenant_id,service,workflow,outcome,correlation_id,
          trace_id,span_id,subject_ref,latency_ms,error_code,metadata)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb)`,
        [item.id, item.schemaVersion, item.type, item.occurredAt, item.tenantId || 'system',
          item.service, item.workflow, item.outcome, item.correlationId, item.traceId, item.spanId,
          item.subjectRef || null, item.latencyMs ?? null, item.errorCode || null, JSON.stringify(item.metadata)],
      );
    }
  } finally {
    await pool.end();
  }
}

async function cleanup() {
  if (testDatabaseUrl) {
    const pool = new pg.Pool({ connectionString: testDatabaseUrl });
    try {
      await pool.query("DELETE FROM operational_actions WHERE correlation_id LIKE $1", [`${marker}%`]);
      await pool.query("DELETE FROM operational_events WHERE correlation_id LIKE $1 OR metadata->>'smoke_marker'=$2", [`${marker}%`, marker]);
    } finally {
      await pool.end();
    }
    return;
  }
  const events = await readEvents();
  await writeEvents(events.filter((item) => item.correlationId !== marker && item.metadata?.smoke_marker !== marker));
  try {
    const actions = JSON.parse(await readFile(actionFile, 'utf8'));
    await writeFile(actionFile, JSON.stringify(actions.filter((item) => item.correlationId !== marker), null, 2), { mode: 0o600 });
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
}

async function run() {
  const session = await createExistingTestSession('hemalrtntest@gmail.com');
  const clinician = session.user;
  assert.ok(['clinician', 'admin'].includes(clinician.role));
  const cookie = session.cookie;
  const now = Date.now();
  const old = new Date(now - 25 * 60_000).toISOString();
  const recent = new Date(now - 2 * 60_000).toISOString();
  const due = new Date(now - 30 * 60_000).toISOString();
  await appendEvents([
    event('journey.intake.started', old, { tenantId: clinician.tenantId, outcome: 'started' }),
    event('appointment.booking.failed', recent, { tenantId: clinician.tenantId, subjectRef: 'smoke-user' }),
    event('appointment.booking.failed', recent, { tenantId: clinician.tenantId, subjectRef: 'smoke-user' }),
    event('appointment.booking.started', recent, { tenantId: clinician.tenantId, outcome: 'started', correlationId: `${marker}-booking` }),
    event('appointment.booking.completed', recent, { tenantId: clinician.tenantId, outcome: 'succeeded', correlationId: `${marker}-booking` }),
    event('journey.intake.started', recent, { tenantId: clinician.tenantId, outcome: 'started', correlationId: `${marker}-completed` }),
    event('journey.intake.completed', recent, { tenantId: clinician.tenantId, outcome: 'succeeded', correlationId: `${marker}-completed`, subjectRef: marker }),
    event('patient.feedback.submitted', recent, { tenantId: clinician.tenantId, outcome: 'succeeded', correlationId: `${marker}-completed`, subjectRef: marker, metadata: { rating: 5, next_step_clear: true } }),
    event('journey.followup.due', due, { tenantId: clinician.tenantId, outcome: 'started', subjectRef: 'smoke-followup' }),
    event('service.call.failed', recent, { tenantId: 'system', service: 'smoke-downstream' }),
    event('service.call.failed', recent, { tenantId: 'system', service: 'smoke-downstream' }),
    event('service.call.completed', recent, { tenantId: 'system', service: 'smoke-downstream', outcome: 'succeeded', latencyMs: 120 }),
  ]);

  const response = await fetch(`${appUrl}/api/operations?window=60`, { headers: { Cookie: cookie } });
  assert.equal(response.status, 200);
  const snapshot = await response.json();
  const categories = new Set(snapshot.alerts.map((alert) => alert.category));
  assert.ok(categories.has('booking_failure'));
  assert.ok(categories.has('abandoned_intake'));
  assert.ok(categories.has('missed_followup'));
  assert.ok(categories.has('service_health'));
  assert.equal(typeof snapshot.slis.serviceAvailabilityPercent, 'number');
  assert.equal(typeof snapshot.slis.bookingCompletionPercent, 'number');
  assert.equal(typeof snapshot.slis.journeyCompletionPercent, 'number');
  assert.equal(typeof snapshot.slis.abandonmentRatePercent, 'number');
  assert.equal(typeof snapshot.slis.averageSatisfaction, 'number');
  assert.ok(snapshot.slis.counts.feedbackResponses >= 1);
  const booking = snapshot.alerts.find((alert) => alert.category === 'booking_failure' && alert.correlationId === marker);
  assert.ok(booking);

  const actionResponse = await fetch(`${appUrl}/api/operations`, {
    method: 'PATCH',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ alertId: booking.id, action: booking.recommendedAction, reason: 'Smoke-test bounded operational action.' }),
  });
  assert.equal(actionResponse.status, 200);
  const action = await actionResponse.json();
  assert.equal(action.action.status, 'OPEN');
  assert.equal(action.action.destinationQueue, 'support');
  console.log('Operational intelligence smoke passed: detection, SLIs, authorization, and bounded action recording work.');
}

run().finally(cleanup).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
