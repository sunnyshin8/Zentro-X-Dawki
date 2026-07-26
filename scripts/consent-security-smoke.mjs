import assert from 'node:assert/strict';
import { createTestSession } from './auth-test-session.mjs';

const appUrl = process.env.DAWKI_SECURITY_APP_URL || 'http://localhost:3000';
const client = `consent-test-${crypto.randomUUID()}`;
let session;

async function request(path, init = {}) {
  const response = await fetch(`${appUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': client,
      ...(session ? { Cookie: session.cookie } : {}),
      ...(init.headers || {}),
    },
  });
  return { response, body: await response.json() };
}

async function run() {
  const unauthenticated = await request('/api/consent');
  assert.equal(unauthenticated.response.status, 401);

  session = await createTestSession(appUrl);
  const grant = await request('/api/consent', {
    method: 'POST',
    body: JSON.stringify({ purpose: 'telehealth', action: 'grant', policyVersion: 'dawki-privacy-v1' }),
  });
  assert.equal(grant.response.status, 201, JSON.stringify(grant.body));
  assert.equal(grant.body.record.status, 'granted');

  const history = await request('/api/consent');
  assert.equal(history.response.status, 200);
  assert.equal(history.body.records[0].status, 'granted');
  assert.equal(history.response.headers.get('cache-control'), 'no-store');

  const withdraw = await request('/api/consent', {
    method: 'POST',
    body: JSON.stringify({ purpose: 'telehealth', action: 'withdraw', policyVersion: 'dawki-privacy-v1' }),
  });
  assert.equal(withdraw.response.status, 201, JSON.stringify(withdraw.body));
  assert.equal(withdraw.body.record.status, 'withdrawn');

  const blocked = await request('/api/dawki/telehealth-verifications', {
    method: 'POST',
    body: JSON.stringify({
      journeyId: crypto.randomUUID(),
      correlationId: crypto.randomUUID(),
      patientId: session.userId,
      risk: 'routine',
      rulesetVersion: 'consent-test',
      roomName: `consent-${crypto.randomUUID()}`,
    }),
  });
  assert.equal(blocked.response.status, 403);
  assert.match(blocked.body.error, /consent/i);

  console.log('Consent security smoke passed: authentication, grant history, withdrawal, and processing refusal.');
}

run().finally(async () => session?.cleanup()).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
