import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { createTestSession } from './auth-test-session.mjs';

const appUrl = process.env.PILOT_TEST_APP_URL || 'http://localhost:3000';
const journeyFile = path.join(process.cwd(), 'data', 'auth', 'journeys.json');
const eventFile = path.join(process.cwd(), 'data', 'operations', 'events.json');
const testDatabaseUrl = process.env.AUTH_TEST_DATABASE_URL;
const journeyId = randomUUID();
const correlationId = randomUUID();
let session;

async function readJson(file, fallback = []) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (error) { if (error?.code === 'ENOENT') return fallback; throw error; }
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(value, null, 2), { mode: 0o600 });
  await rename(temporary, file);
}

async function cleanup() {
  if (testDatabaseUrl) {
    const pool = new pg.Pool({ connectionString: testDatabaseUrl });
    try {
      await pool.query('DELETE FROM operational_events WHERE correlation_id=$1', [correlationId]);
      await pool.query('DELETE FROM journey_events WHERE journey_id=$1', [journeyId]);
      await pool.query('DELETE FROM dawki_journeys WHERE id=$1', [journeyId]);
    } finally {
      await pool.end();
    }
    await session?.cleanup();
    return;
  }
  await writeJson(journeyFile, (await readJson(journeyFile)).filter((item) => item.id !== journeyId));
  await writeJson(eventFile, (await readJson(eventFile)).filter((item) => item.correlationId !== correlationId));
  await session?.cleanup();
}

async function run() {
  session = await createTestSession(appUrl);
  const cookie = session.cookie;
  const readinessResponse = await fetch(`${appUrl}/api/health/ready`, { headers: { Cookie: cookie } });
  const readiness = await readinessResponse.json();
  assert.equal(readiness.status, 'ready');
  assert.equal(readiness.checks.deploymentGate, 'ready');
  assert.ok(['prototype', 'shadow', 'patient'].includes(readiness.pilot.mode));
  assert.equal(readiness.pilot.paused, false);

  const now = new Date().toISOString();
  if (testDatabaseUrl) {
    const pool = new pg.Pool({ connectionString: testDatabaseUrl });
    try {
      await pool.query(
        `INSERT INTO dawki_journeys
         (id,tenant_id,user_id,workflow,state,risk,ruleset_version,correlation_id,context,created_at,updated_at)
         VALUES ($1,$2,$3,'fever_intake','completed','routine','smoke',$4,$5::jsonb,$6,$6)`,
        [journeyId, session.tenantId, session.userId, correlationId, JSON.stringify({ smoke_test: true }), now],
      );
    } finally {
      await pool.end();
    }
  } else {
    const journeys = await readJson(journeyFile);
    await writeJson(journeyFile, [...journeys, {
      id: journeyId,
      tenantId: session.tenantId,
      userId: session.userId,
      workflow: 'fever_intake',
      state: 'completed',
      risk: 'routine',
      rulesetVersion: 'smoke',
      correlationId,
      context: { smoke_test: true },
      createdAt: now,
      updatedAt: now,
    }]);
  }

  const feedbackResponse = await fetch(`${appUrl}/api/dawki/feedback`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ journeyId, correlationId, rating: 5, nextStepClear: true }),
  });
  assert.equal(feedbackResponse.status, 201);

  const unauthorizedResponse = await fetch(`${appUrl}/api/dawki/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ journeyId, correlationId, rating: 5, nextStepClear: true }),
  });
  assert.equal(unauthorizedResponse.status, 401);
  const otherJourneyResponse = await fetch(`${appUrl}/api/dawki/feedback`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ journeyId: randomUUID(), correlationId, rating: 5, nextStepClear: true }),
  });
  assert.equal(otherJourneyResponse.status, 404);
  console.log('Pilot readiness smoke passed: service/deployment gate and owner-scoped PHI-safe feedback work.');
}

run().finally(cleanup).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
