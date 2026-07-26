import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createExistingTestSession } from './auth-test-session.mjs';

const appUrl = process.env.VENDOR_TEST_APP_URL || 'http://localhost:3000';

async function run() {
  const session = await createExistingTestSession('hemalrtntest@gmail.com');
  assert.ok(['clinician', 'admin'].includes(session.user.role));
  const cookie = session.cookie;

  const clinicalRoutes = [
    '/api/clinician/analytics',
    '/api/clinician/predictions',
    '/api/clinician/smart-prescriptions',
    '/api/clinician/medication-interactions',
    '/api/clinician/icu-management',
  ];
  for (const route of clinicalRoutes) {
    const response = await fetch(`${appUrl}${route}`, { headers: { Cookie: cookie } });
    assert.equal(response.status, 503, `${route} must fail closed`);
    assert.match(JSON.stringify(await response.json()), /disabled|pending/i);
  }

  const chatResponse = await fetch(`${appUrl}/api/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: 'What is Zentro?', context: 'healthcare_support' }),
  });
  const chatBody = await chatResponse.json();
  if (chatResponse.status === 200) {
    assert.equal(chatBody.retrieval_mode, 'dawki-unsupported-refusal');
    assert.equal(chatBody.provenance.model.provider, 'none');
  } else {
    assert.equal(chatResponse.status, 503);
    assert.equal(chatBody.retrieval_mode, 'safe-fallback');
  }

  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
    .split('\n').filter((file) => file && !file.endsWith('.zip'));
  for (const file of files) {
    let content;
    try { content = await readFile(file, 'utf8'); } catch { continue; }
    assert.doesNotMatch(content, /AIza[0-9A-Za-z_-]{20,}/, `Google API-key-shaped value found in ${file}`);
  }
  const applicationSource = (await Promise.all([
    readFile('src/app/api/chat/route.ts', 'utf8'),
    readFile('src/app/api/clinician/analytics/route.ts', 'utf8'),
    readFile('src/utils/geminiAI.ts', 'utf8'),
  ])).join('\n');
  assert.doesNotMatch(applicationSource, /NEXT_PUBLIC_.*(?:KEY|SECRET|PASSWORD|TOKEN)/);
  assert.doesNotMatch(applicationSource, /generativelanguage|GoogleGenerativeAI|generateContent\s*\(/);
  console.log('Vendor boundary smoke passed: clinical AI fails closed, chat uses Dawki or safe fallback, and direct model clients are absent.');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
