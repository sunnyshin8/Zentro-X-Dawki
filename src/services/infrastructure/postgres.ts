import 'server-only';

import { Pool } from 'pg';
import { secretValue } from '@/services/infrastructure/secrets';

const globalPostgres = globalThis as typeof globalThis & { dawkiPostgres?: Pool };

function requireTransportEncryption() {
  return process.env.NODE_ENV === 'production'
    && process.env.ZENTRO_LOCAL_CONTAINER_VALIDATION !== 'true';
}

export function postgresConfigured() {
  return Boolean(secretValue('DATABASE_URL') || secretValue('POSTGRES_URL'));
}

export function postgresPool() {
  const connectionString = secretValue('DATABASE_URL') || secretValue('POSTGRES_URL');
  if (!connectionString) throw new Error('PostgreSQL is not configured.');
  if (!globalPostgres.dawkiPostgres) {
    globalPostgres.dawkiPostgres = new Pool({
      connectionString,
      max: Number(process.env.POSTGRES_POOL_MAX || 10),
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 30_000,
      ssl: requireTransportEncryption() || process.env.POSTGRES_SSL === 'true'
        ? { rejectUnauthorized: true }
        : undefined,
    });
    globalPostgres.dawkiPostgres.on('error', () => undefined);
  }
  return globalPostgres.dawkiPostgres;
}

export async function postgresReady() {
  if (!postgresConfigured()) return false;
  await postgresPool().query('SELECT 1');
  return true;
}
