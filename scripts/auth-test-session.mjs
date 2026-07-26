import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import pg from 'pg';

const authFile = new URL('../data/auth/auth.json', import.meta.url);
const consentFile = new URL('../data/auth/consent.json', import.meta.url);
const journeysFile = new URL('../data/auth/journeys.json', import.meta.url);
const testDatabaseUrl = process.env.AUTH_TEST_DATABASE_URL;
const sessionSecret = process.env.AUTH_SESSION_SECRET
  || (testDatabaseUrl
    ? 'local-container-session-secret-change-before-production'
    : 'dawki-development-session-secret-change-before-production');

function signedCookie(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.fullName,
    role: user.role,
    version: user.sessionVersion,
    exp: Math.floor(Date.now() / 1000) + 900,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', sessionSecret).update(encoded).digest('base64url');
  return `dawki_session=${encoded}.${signature}`;
}

export async function createExistingTestSession(email) {
  let user;
  if (testDatabaseUrl) {
    const pool = new pg.Pool({ connectionString: testDatabaseUrl });
    try {
      const result = await pool.query(
        `SELECT id, tenant_id, full_name, email, role, session_version, verified
         FROM auth_users WHERE email=$1`,
        [email],
      );
      const row = result.rows[0];
      if (row) {
        user = {
          id: row.id,
          tenantId: row.tenant_id,
          fullName: row.full_name,
          email: row.email,
          role: row.role,
          sessionVersion: row.session_version,
          verified: row.verified,
        };
      }
    } finally {
      await pool.end();
    }
  } else {
    const state = JSON.parse(await readFile(authFile, 'utf8'));
    user = state.users.find((candidate) => candidate.email === email);
  }
  assert.ok(user?.verified, `Verified test account ${email} is unavailable.`);
  return { cookie: signedCookie(user), user };
}

async function preparePostgresUser(email, role) {
  const pool = new pg.Pool({
    connectionString: testDatabaseUrl,
    ssl: process.env.AUTH_TEST_POSTGRES_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
  try {
    const result = await pool.query(
      `UPDATE auth_users
       SET verified=TRUE, role=$2, updated_at=NOW()
       WHERE email=$1
       RETURNING id`,
      [email, role],
    );
    assert.ok(result.rows[0], 'Automated signup record was not persisted in PostgreSQL.');
    return result.rows[0].id;
  } finally {
    await pool.end();
  }
}

async function cleanupPostgresUser(email, userId) {
  const pool = new pg.Pool({
    connectionString: testDatabaseUrl,
    ssl: process.env.AUTH_TEST_POSTGRES_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM auth_otps WHERE email=$1', [email]);
    await client.query('DELETE FROM health_documents WHERE owner_user_id=$1 OR reviewed_by=$1', [userId]);
    await client.query('DELETE FROM privacy_requests WHERE user_id=$1', [userId]);
    await client.query('DELETE FROM reminder_jobs WHERE user_id=$1', [userId]);
    await client.query('DELETE FROM care_delegations WHERE owner_user_id=$1 OR delegate_user_id=$1', [userId]);
    await client.query(
      'DELETE FROM journey_events WHERE journey_id IN (SELECT id FROM dawki_journeys WHERE user_id=$1)',
      [userId],
    );
    await client.query('DELETE FROM dawki_journeys WHERE user_id=$1', [userId]);
    await client.query('DELETE FROM consent_records WHERE user_id=$1', [userId]);
    await client.query('DELETE FROM auth_users WHERE id=$1 AND email LIKE $2', [userId, 'automated-%@example.invalid']);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

async function jsonRequest(appUrl, path, body, cookie = '', client = 'automated-auth-test') {
  const response = await fetch(`${appUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': client, ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  return { response, data };
}

export async function createTestSession(appUrl, role = 'patient') {
  const id = crypto.randomUUID();
  const email = `automated-${id}@example.invalid`;
  const client = `automated-${id}`;
  const password = 'AutomatedPass123';
  const signup = await jsonRequest(appUrl, '/api/auth/signup', {
    fullName: 'Automated Test User', mobile: '+91 90000 00000', email, password,
  }, '', client);
  assert.equal(signup.response.status, 201, JSON.stringify(signup.data));
  let cookie;
  let userId;
  if (signup.data.developmentOtp) {
    assert.match(signup.data.developmentOtp, /^\d{6}$/);
    const verification = await jsonRequest(appUrl, '/api/auth/verify-otp', { email, otp: signup.data.developmentOtp }, '', client);
    assert.equal(verification.response.status, 200, JSON.stringify(verification.data));
    cookie = (verification.response.headers.get('set-cookie') || '').split(';')[0];
    userId = verification.data.user.id;
  } else {
    // Local live tests may run with real SMTP configured. Avoid depending on an inbox:
    // verify only the isolated example.invalid test record in the configured test adapter.
    if (testDatabaseUrl) {
      userId = await preparePostgresUser(email, role);
    } else {
      const state = JSON.parse(await readFile(authFile, 'utf8'));
      const user = state.users.find((candidate) => candidate.email === email);
      assert.ok(user);
      user.verified = true;
      user.role = role;
      userId = user.id;
      await writeFile(authFile, JSON.stringify(state, null, 2), { mode: 0o600 });
    }
    const login = await jsonRequest(appUrl, '/api/auth/login', { email, password }, '', client);
    assert.equal(login.response.status, 200, JSON.stringify(login.data));
    cookie = (login.response.headers.get('set-cookie') || '').split(';')[0];
  }

  if (role !== 'patient' && signup.data.developmentOtp) {
    if (testDatabaseUrl) {
      userId = await preparePostgresUser(email, role);
    } else {
      const state = JSON.parse(await readFile(authFile, 'utf8'));
      const user = state.users.find((candidate) => candidate.email === email);
      assert.ok(user);
      user.role = role;
      await writeFile(authFile, JSON.stringify(state, null, 2), { mode: 0o600 });
    }
    const login = await jsonRequest(appUrl, '/api/auth/login', { email, password }, '', client);
    assert.equal(login.response.status, 200, JSON.stringify(login.data));
    cookie = (login.response.headers.get('set-cookie') || '').split(';')[0];
  }

  return {
    cookie,
    email,
    userId,
    tenantId: '00000000-0000-4000-8000-000000000001',
    async cleanup() {
      if (testDatabaseUrl) {
        await cleanupPostgresUser(email, userId);
        return;
      }
      try {
        const state = JSON.parse(await readFile(authFile, 'utf8'));
        state.users = state.users.filter((user) => user.email !== email);
        state.otps = state.otps.filter((record) => record.email !== email);
        await writeFile(authFile, JSON.stringify(state, null, 2), { mode: 0o600 });
      } catch (error) {
        if (error?.code !== 'ENOENT') throw error;
      }
      for (const file of [consentFile, journeysFile]) {
        try {
          const records = JSON.parse(await readFile(file, 'utf8'));
          await writeFile(file, JSON.stringify(records.filter((record) => record.userId !== userId), null, 2), { mode: 0o600 });
        } catch (error) {
          if (error?.code !== 'ENOENT') throw error;
        }
      }
    },
  };
}
