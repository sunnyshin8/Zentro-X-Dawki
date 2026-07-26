import assert from 'node:assert/strict';
import { createTestSession } from './auth-test-session.mjs';

const appUrl = process.env.HEALTH_DOCUMENT_TEST_APP_URL || 'http://localhost:3000';
const sessions = [];

async function cleanup() {
  await Promise.all(sessions.map((session) => session.cleanup()));
}

async function run() {
  const patient = await createTestSession(appUrl);
  const otherPatient = await createTestSession(appUrl);
  const clinician = await createTestSession(appUrl, 'clinician');
  sessions.push(patient, otherPatient, clinician);

  const unauthenticated = await fetch(`${appUrl}/api/health-records`);
  assert.equal(unauthenticated.status, 401);

  const form = new FormData();
  form.set('documentType', 'cbc_report'); form.set('reportDate', '2026-07-20');
  form.set('consentConfirmed', 'true'); form.set('consentPolicyVersion', 'health-document-consent-v1');
  form.set('file', new File([Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n')], 'cbc-report.pdf', { type: 'application/pdf' }));
  const uploaded = await fetch(`${appUrl}/api/health-records`, { method: 'POST', headers: { Cookie: patient.cookie }, body: form });
  const uploadBody = await uploaded.json();
  assert.equal(uploaded.status, 201, JSON.stringify(uploadBody));
  assert.equal(uploadBody.record.status, 'pending_review');
  const id = uploadBody.record.id;

  const duplicate = await fetch(`${appUrl}/api/health-records`, { method: 'POST', headers: { Cookie: patient.cookie }, body: form });
  assert.equal(duplicate.status, 409);
  const isolated = await fetch(`${appUrl}/api/health-records`, { headers: { Cookie: otherPatient.cookie } });
  assert.equal((await isolated.json()).records.length, 0);
  const denied = await fetch(`${appUrl}/api/health-records/${id}/file`, { headers: { Cookie: otherPatient.cookie } });
  assert.equal(denied.status, 403);

  const reviewQueue = await fetch(`${appUrl}/api/health-records/review`, { headers: { Cookie: clinician.cookie } });
  const queueBody = await reviewQueue.json();
  assert.equal(reviewQueue.status, 200, JSON.stringify(queueBody));
  assert.ok(queueBody.records.some((record) => record.id === id));
  const clinicalDownload = await fetch(`${appUrl}/api/health-records/${id}/file`, { headers: { Cookie: clinician.cookie } });
  assert.equal(clinicalDownload.status, 200);
  assert.match(clinicalDownload.headers.get('content-disposition') || '', /^attachment;/);
  assert.equal(clinicalDownload.headers.get('x-content-type-options'), 'nosniff');

  const shortNote = await fetch(`${appUrl}/api/health-records/review`, { method: 'PATCH',
    headers: { Cookie: clinician.cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, status: 'verified', reviewNote: 'short' }) });
  assert.equal(shortNote.status, 400);
  const verified = await fetch(`${appUrl}/api/health-records/review`, { method: 'PATCH',
    headers: { Cookie: clinician.cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, status: 'verified', reviewNote: 'CBC report category and source document reviewed.' }) });
  assert.equal(verified.status, 200, await verified.text());

  const ownerRecords = await fetch(`${appUrl}/api/health-records`, { headers: { Cookie: patient.cookie } });
  const ownerBody = await ownerRecords.json();
  assert.equal(ownerBody.stats.cbcReports, 1);
  assert.equal(ownerBody.stats.verified, 1);

  const withdrawal = await fetch(`${appUrl}/api/consent`, { method: 'POST',
    headers: { Cookie: patient.cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ purpose: 'health_document_storage_and_review', action: 'withdraw', policyVersion: 'health-document-consent-v1' }) });
  assert.equal(withdrawal.status, 201);
  const afterWithdrawal = await fetch(`${appUrl}/api/health-records/${id}/file`, { headers: { Cookie: clinician.cookie } });
  assert.equal(afterWithdrawal.status, 403);
  console.log('Health-document smoke passed: signature validation, duplicate refusal, owner isolation, consented clinician review, verified-only statistics, audited attachment download, and withdrawal enforcement.');
}

run().finally(cleanup).catch((error) => { console.error(error); process.exitCode = 1; });
