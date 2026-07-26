import assert from 'node:assert/strict';
import { createExistingTestSession, createTestSession } from './auth-test-session.mjs';

const appUrl = process.env.DASHBOARD_TEST_APP_URL || 'http://localhost:3000';
const createdSessions = [];

async function dashboard(cookie) {
  const response = await fetch(`${appUrl}/dashboard`, { headers: { Cookie: cookie }, redirect: 'manual' });
  const text = await response.text();
  assert.equal(response.status, 200);
  return text;
}

async function clinicalApi(cookie, path) {
  const response = await fetch(`${appUrl}${path}`, {
    headers: { Cookie: cookie },
    redirect: 'manual',
  });
  const body = await response.json();
  return { response, body };
}

async function cleanup() {
  await Promise.all(createdSessions.map((session) => session.cleanup()));
}

async function run() {
  const demo = await createExistingTestSession('hemalrtntest@gmail.com');
  assert.equal(demo.user.role, 'clinician');
  const otherClinician = await createTestSession(appUrl, 'clinician');
  const patient = await createTestSession(appUrl);
  createdSessions.push(otherClinician, patient);

  const demoHtml = await dashboard(demo.cookie);
  assert.match(demoHtml, /Restricted prototype data/);
  assert.match(demoHtml, /Clinical safety queue/);
  assert.match(demoHtml, /Today(?:&#x27;|')s prototype schedule/);
  const demoDirectory = await clinicalApi(demo.cookie, '/api/clinician/patients');
  assert.equal(demoDirectory.response.status, 200);
  assert.ok(demoDirectory.body.patients.length > 0);
  assert.equal(demoDirectory.response.headers.get('cache-control'), 'private, no-store');

  for (const session of [otherClinician, patient]) {
    const html = await dashboard(session.cookie);
    assert.match(html, /No prototype clinical records are shown/);
    assert.doesNotMatch(html, /Restricted prototype data|Clinical safety queue|Synthetic patient records|DJ-1048/);
    const directory = await clinicalApi(session.cookie, '/api/clinician/patients');
    assert.equal(directory.response.status, 403);
    assert.equal(directory.response.headers.get('cache-control'), 'no-store');
    assert.equal(directory.body.patients, undefined);
    const history = await clinicalApi(session.cookie, '/api/clinician/health-history');
    assert.equal(history.response.status, 403);
    assert.equal(history.body.healthHistory, undefined);
    const ownConsultations = await clinicalApi(session.cookie, '/api/telehealth/history');
    assert.equal(ownConsultations.response.status, 200);
    assert.ok(Array.isArray(ownConsultations.body.consultations));
    for (const consultation of ownConsultations.body.consultations) {
      assert.equal(consultation.patientId, undefined);
      assert.equal(consultation.roomName, undefined);
      assert.equal(consultation.journeyId, undefined);
      assert.equal(consultation.correlationId, undefined);
    }
  }

  console.log('Dashboard isolation smoke passed: patient directories stay restricted while each user receives only their own minimized consultation history.');
}

run().finally(cleanup).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
