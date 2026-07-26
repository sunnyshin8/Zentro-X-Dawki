import assert from 'node:assert/strict';
import { createTestSession } from './auth-test-session.mjs';

const appUrl = process.env.PRIVACY_TEST_APP_URL || 'http://localhost:3000';
const testClient = `privacy-smoke-${process.pid}-${Date.now()}`;
let session;

async function run() {
  session = await createTestSession(appUrl);
  const cookie = session.cookie;

  const exportResponse = await fetch(`${appUrl}/api/privacy/export`, { headers: { Cookie: cookie, 'X-Forwarded-For': testClient } });
  assert.equal(exportResponse.status, 200);
  assert.match(exportResponse.headers.get('content-disposition') || '', /attachment/);
  assert.match(exportResponse.headers.get('x-content-sha256') || '', /^[a-f0-9]{64}$/);
  const exportText = await exportResponse.text();
  const exported = JSON.parse(exportText);
  const serializedKeys = [];
  const collectKeys = (value) => {
    if (!value || typeof value !== 'object') return;
    for (const [key, nested] of Object.entries(value)) { serializedKeys.push(key); collectKeys(nested); }
  };
  collectKeys(exported);
  assert.ok(!serializedKeys.some((key) => /password|otpHash|sessionToken|credential/i.test(key)));
  assert.equal(exported.account.id, session.userId);

  const createResponse = await fetch(`${appUrl}/api/privacy/requests`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-Forwarded-For': testClient },
    body: JSON.stringify({ requestType: 'access', policyVersion: 'dawki-data-rights-v1' }),
  });
  assert.equal(createResponse.status, 201);
  const created = await createResponse.json();
  assert.equal(created.request.status, 'RECEIVED');

  const duplicateResponse = await fetch(`${appUrl}/api/privacy/requests`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json', 'X-Forwarded-For': testClient },
    body: JSON.stringify({ requestType: 'access', policyVersion: 'dawki-data-rights-v1' }),
  });
  assert.equal(duplicateResponse.status, 409);

  const unauthorized = await fetch(`${appUrl}/api/privacy/export`, { headers: { 'X-Forwarded-For': testClient } });
  assert.equal(unauthorized.status, 401);
  console.log('Privacy rights smoke passed: authenticated export, secret exclusion, request tracking, duplicate refusal, and access control work.');
}

run().finally(async () => session?.cleanup()).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
