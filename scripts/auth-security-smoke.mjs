import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

const appUrl = process.env.AUTH_TEST_APP_URL || 'http://localhost:3000';
const id = crypto.randomUUID();
const email = `auth-smoke-${id}@example.invalid`;
const password = 'SecurePass123';
const replacementPassword = 'NewSecurePass456';
const clientIp = `auth-smoke-${id}`;
let cookie = '';
let originalCookie = '';

async function request(path, init = {}, expectedStatus) {
  const response = await fetch(`${appUrl}${path}`, {
    redirect: 'manual',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': clientIp,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(init.headers || {}),
    },
  });
  const text = await response.text();
  const body = text && response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : null;
  if (expectedStatus !== undefined) assert.equal(response.status, expectedStatus, `${path}: ${text.slice(0, 400)}`);
  return { response, body };
}

async function cleanup() {
  const file = new URL('../data/auth/auth.json', import.meta.url);
  try {
    const state = JSON.parse(await readFile(file, 'utf8'));
    state.users = state.users.filter((user) => user.email !== email);
    state.otps = state.otps.filter((record) => record.email !== email);
    await writeFile(file, JSON.stringify(state, null, 2), { mode: 0o600 });
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
}

async function run() {
  const protectedPage = await request('/dashboard', {}, 307);
  assert.match(protectedPage.response.headers.get('location') || '', /\/login\?next=/);

  const signup = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ fullName: 'Auth Smoke Patient', mobile: '+91 90000 00000', email, password }),
  }, 201);
  assert.match(signup.body.developmentOtp || '', /^\d{6}$/, 'Development OTP unavailable; use a test mailbox when SMTP is configured.');

  const resent = await request('/api/auth/resend-otp', {
    method: 'POST', body: JSON.stringify({ email }),
  }, 200);
  assert.match(resent.body.developmentOtp || '', /^\d{6}$/);

  await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, 403);
  await request('/api/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, otp: '000000' }) }, 400);
  const verified = await request('/api/auth/verify-otp', {
    method: 'POST', body: JSON.stringify({ email, otp: resent.body.developmentOtp }),
  }, 200);
  const setCookie = verified.response.headers.get('set-cookie') || '';
  assert.match(setCookie, /dawki_session=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);
  cookie = setCookie.split(';')[0];
  originalCookie = cookie;

  const session = await request('/api/auth/session', {}, 200);
  assert.equal(session.body.user.email, email);
  await request('/dashboard', {}, 200);
  const clinician = await request('/clinician', {}, 307);
  assert.match(clinician.response.headers.get('location') || '', /clinician_access_required/);
  await request('/api/clinician/analytics', {}, 403);

  cookie = '';
  await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: 'WrongPassword1' }) }, 401);
  const forgot = await request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }, 200);
  assert.match(forgot.body.developmentOtp || '', /^\d{6}$/);
  await request('/api/auth/reset-password', {
    method: 'POST', body: JSON.stringify({ email, otp: forgot.body.developmentOtp, password: replacementPassword }),
  }, 200);
  cookie = originalCookie;
  await request('/api/auth/session', {}, 401);
  await request('/dashboard', {}, 307);
  cookie = '';
  await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, 401);
  const login = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: replacementPassword }) }, 200);
  assert.match(login.response.headers.get('set-cookie') || '', /HttpOnly/i);

  console.log('Auth security smoke passed: route protection, signup, OTP verification, secure cookie, session, login refusal, and password reset.');
}

run().finally(cleanup).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
