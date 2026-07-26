import 'server-only';

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AuthRole } from './authSecurity';
import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';

const DEFAULT_TENANT_ID = '00000000-0000-4000-8000-000000000001';

export interface AuthUser {
  id: string;
  tenantId: string;
  fullName: string;
  mobile: string;
  email: string;
  role: AuthRole;
  passwordHash: string;
  passwordSalt: string;
  verified: boolean;
  sessionVersion: number;
  createdAt: string;
  updatedAt: string;
}

interface OtpRecord {
  email: string;
  purpose: 'signup' | 'reset';
  otpHash: string;
  expiresAt: string;
  attempts: number;
}

interface AuthState {
  users: AuthUser[];
  otps: OtpRecord[];
}

const authDirectory = path.join(process.cwd(), 'data', 'auth');
const authFile = path.join(authDirectory, 'auth.json');
let mutationQueue: Promise<unknown> = Promise.resolve();

async function readState(): Promise<AuthState> {
  try {
    const parsed = JSON.parse(await readFile(authFile, 'utf8')) as AuthState;
    return {
      users: (parsed.users || []).map((user) => ({ ...user, tenantId: user.tenantId || DEFAULT_TENANT_ID })),
      otps: parsed.otps || [],
    };
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return { users: [], otps: [] };
    throw error;
  }
}

async function writeState(state: AuthState) {
  await mkdir(authDirectory, { recursive: true });
  const temporary = `${authFile}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(state, null, 2), { mode: 0o600 });
  await rename(temporary, authFile);
}

async function mutate<T>(operation: (state: AuthState) => Promise<T> | T): Promise<T> {
  const run = mutationQueue.then(async () => {
    const state = await readState();
    const result = await operation(state);
    await writeState(state);
    return result;
  });
  mutationQueue = run.catch(() => undefined);
  return run;
}

export async function findUserByEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  if (postgresConfigured()) {
    const result = await postgresPool().query('SELECT * FROM auth_users WHERE email = $1 ORDER BY created_at LIMIT 1', [normalized]);
    return result.rows[0] ? userFromRow(result.rows[0]) : null;
  }
  requireProductionPostgres();
  return (await readState()).users.find((user) => user.email === normalized) || null;
}

export async function findUserById(id: string) {
  if (postgresConfigured()) {
    const result = await postgresPool().query('SELECT * FROM auth_users WHERE id = $1', [id]);
    return result.rows[0] ? userFromRow(result.rows[0]) : null;
  }
  requireProductionPostgres();
  return (await readState()).users.find((user) => user.id === id) || null;
}

export async function createOrRefreshPendingUser(input: {
  fullName: string;
  mobile: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
}) {
  if (postgresConfigured()) {
    const pool = postgresPool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const email = input.email.trim().toLowerCase();
      const existing = await client.query('SELECT * FROM auth_users WHERE tenant_id = $1 AND email = $2 FOR UPDATE', [DEFAULT_TENANT_ID, email]);
      if (existing.rows[0]?.verified) throw new Error('account_exists');
      const result = existing.rows[0]
        ? await client.query(`UPDATE auth_users SET full_name=$1, mobile=$2, password_hash=$3, password_salt=$4, updated_at=NOW()
            WHERE id=$5 RETURNING *`, [input.fullName.trim(), input.mobile.trim(), input.passwordHash, input.passwordSalt, existing.rows[0].id])
        : await client.query(`INSERT INTO auth_users
            (id, tenant_id, full_name, mobile, email, role, password_hash, password_salt)
            VALUES ($1,$2,$3,$4,$5,'patient',$6,$7) RETURNING *`,
            [randomUUID(), DEFAULT_TENANT_ID, input.fullName.trim(), input.mobile.trim(), email, input.passwordHash, input.passwordSalt]);
      await client.query('COMMIT');
      return userFromRow(result.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  requireProductionPostgres();
  return mutate((state) => {
    const email = input.email.trim().toLowerCase();
    const existing = state.users.find((user) => user.email === email);
    if (existing?.verified) throw new Error('account_exists');
    const now = new Date().toISOString();
    if (existing) {
      Object.assign(existing, { ...input, email, updatedAt: now });
      return existing;
    }
    const user: AuthUser = {
      id: randomUUID(),
      tenantId: DEFAULT_TENANT_ID,
      fullName: input.fullName.trim(),
      mobile: input.mobile.trim(),
      email,
      role: 'patient',
      passwordHash: input.passwordHash,
      passwordSalt: input.passwordSalt,
      verified: false,
      sessionVersion: 1,
      createdAt: now,
      updatedAt: now,
    };
    state.users.push(user);
    return user;
  });
}

export async function saveOtp(email: string, purpose: OtpRecord['purpose'], otpHash: string) {
  if (postgresConfigured()) {
    await postgresPool().query(`INSERT INTO auth_otps (email,purpose,otp_hash,expires_at,attempts)
      VALUES ($1,$2,$3,NOW()+INTERVAL '10 minutes',0)
      ON CONFLICT (email,purpose) DO UPDATE SET otp_hash=EXCLUDED.otp_hash, expires_at=EXCLUDED.expires_at, attempts=0, created_at=NOW()`,
    [email.trim().toLowerCase(), purpose, otpHash]);
    return;
  }
  requireProductionPostgres();
  return mutate((state) => {
    const normalized = email.trim().toLowerCase();
    state.otps = state.otps.filter((record) => !(record.email === normalized && record.purpose === purpose));
    state.otps.push({
      email: normalized,
      purpose,
      otpHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      attempts: 0,
    });
  });
}

export async function consumeOtp(email: string, purpose: OtpRecord['purpose'], matches: (hash: string) => boolean) {
  if (postgresConfigured()) {
    const client = await postgresPool().connect();
    try {
      await client.query('BEGIN');
      const normalized = email.trim().toLowerCase();
      const result = await client.query('SELECT * FROM auth_otps WHERE email=$1 AND purpose=$2 FOR UPDATE', [normalized, purpose]);
      const record = result.rows[0];
      if (!record || new Date(record.expires_at).getTime() <= Date.now() || record.attempts >= 5) {
        await client.query('DELETE FROM auth_otps WHERE email=$1 AND purpose=$2', [normalized, purpose]);
        await client.query('COMMIT');
        return false;
      }
      if (!matches(record.otp_hash)) {
        await client.query('UPDATE auth_otps SET attempts=attempts+1 WHERE email=$1 AND purpose=$2', [normalized, purpose]);
        await client.query('COMMIT');
        return false;
      }
      await client.query('DELETE FROM auth_otps WHERE email=$1 AND purpose=$2', [normalized, purpose]);
      await client.query('COMMIT');
      return true;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  requireProductionPostgres();
  return mutate((state) => {
    const normalized = email.trim().toLowerCase();
    const index = state.otps.findIndex((record) => record.email === normalized && record.purpose === purpose);
    if (index < 0) return false;
    const record = state.otps[index];
    if (new Date(record.expiresAt).getTime() <= Date.now() || record.attempts >= 5) {
      state.otps.splice(index, 1);
      return false;
    }
    record.attempts += 1;
    if (!matches(record.otpHash)) return false;
    state.otps.splice(index, 1);
    return true;
  });
}

export async function markUserVerified(email: string) {
  const normalized = email.trim().toLowerCase();
  const demoClinicianEmail = process.env.DEMO_CLINICIAN_EMAIL?.trim().toLowerCase();
  if (postgresConfigured()) {
    const result = await postgresPool().query(`UPDATE auth_users SET verified=TRUE,
      role=CASE WHEN $2::text IS NOT NULL AND email=$2 THEN 'clinician' ELSE role END, updated_at=NOW()
      WHERE email=$1 RETURNING *`, [normalized, demoClinicianEmail || null]);
    return result.rows[0] ? userFromRow(result.rows[0]) : null;
  }
  requireProductionPostgres();
  return mutate((state) => {
    const user = state.users.find((candidate) => candidate.email === normalized);
    if (!user) return null;
    user.verified = true;
    if (demoClinicianEmail && user.email === demoClinicianEmail) user.role = 'clinician';
    user.updatedAt = new Date().toISOString();
    return user;
  });
}

export async function replacePassword(email: string, passwordHash: string, passwordSalt: string) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(`UPDATE auth_users SET password_hash=$1,password_salt=$2,session_version=session_version+1,updated_at=NOW()
      WHERE email=$3 AND verified=TRUE RETURNING *`, [passwordHash, passwordSalt, email.trim().toLowerCase()]);
    return result.rows[0] ? userFromRow(result.rows[0]) : null;
  }
  requireProductionPostgres();
  return mutate((state) => {
    const user = state.users.find((candidate) => candidate.email === email.trim().toLowerCase() && candidate.verified);
    if (!user) return null;
    user.passwordHash = passwordHash;
    user.passwordSalt = passwordSalt;
    user.sessionVersion += 1;
    user.updatedAt = new Date().toISOString();
    return user;
  });
}

export function publicUser(user: AuthUser) {
  return { id: user.id, tenantId: user.tenantId, fullName: user.fullName, mobile: user.mobile, email: user.email, role: user.role };
}

function requireProductionPostgres() {
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL must be configured in production.');
}

function userFromRow(row: Record<string, unknown>): AuthUser {
  return {
    id: String(row.id),
    tenantId: String(row.tenant_id),
    fullName: String(row.full_name),
    mobile: String(row.mobile),
    email: String(row.email),
    role: row.role as AuthRole,
    passwordHash: String(row.password_hash),
    passwordSalt: String(row.password_salt),
    verified: Boolean(row.verified),
    sessionVersion: Number(row.session_version),
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}
