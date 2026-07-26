import { createHmac, randomBytes, randomInt, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { secretValue } from '@/services/infrastructure/secrets';

const scrypt = promisify(scryptCallback);
const SESSION_TTL_SECONDS = 8 * 60 * 60;

export type AuthRole = 'patient' | 'guardian' | 'clinician' | 'support' | 'admin';

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role: AuthRole;
  version: number;
  exp: number;
}

function secret(): string {
  const configured = secretValue('AUTH_SESSION_SECRET');
  if (configured && (process.env.NODE_ENV !== 'production' || Buffer.byteLength(configured, 'utf8') >= 32)) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('AUTH_SESSION_SECRET must contain at least 32 bytes in production.');
  }
  return 'dawki-development-session-secret-change-before-production';
}

export async function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  const derived = await scrypt(password, salt, 64) as Buffer;
  return { hash: derived.toString('hex'), salt };
}

export async function verifyPassword(password: string, salt: string, expectedHash: string) {
  const derived = await scrypt(password, salt, 64) as Buffer;
  const expected = Buffer.from(expectedHash, 'hex');
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

export function generateOtp() {
  return String(randomInt(100000, 1000000));
}

export function hashOtp(email: string, purpose: string, otp: string) {
  return createHmac('sha256', secret()).update(`${email.toLowerCase()}:${purpose}:${otp}`).digest('hex');
}

export function compareOtp(email: string, purpose: string, otp: string, expectedHash: string) {
  const actual = Buffer.from(hashOtp(email, purpose, otp), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createSessionToken(payload: Omit<SessionPayload, 'exp'>) {
  const complete: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(complete)).toString('base64url');
  const signature = createHmac('sha256', secret()).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [encoded, signature] = token.split('.');
    if (!encoded || !signature) return null;
    const expected = createHmac('sha256', secret()).update(encoded).digest();
    const supplied = Buffer.from(signature, 'base64url');
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.sub || !payload.email || !payload.role || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export const sessionMaxAge = SESSION_TTL_SECONDS;
