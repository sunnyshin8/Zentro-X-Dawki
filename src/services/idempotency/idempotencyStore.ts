import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';

interface LocalRecord {
  tenantId: string; key: string; operation: string; requestHash: string;
  responseStatus?: number; responseBody?: unknown; expiresAt: string;
}
export type IdempotencyStart =
  | { state: 'started'; requestHash: string }
  | { state: 'replay'; status: number; body: unknown }
  | { state: 'in_progress' }
  | { state: 'conflict' };

const file = path.join(process.cwd(), 'data', 'operations', 'idempotency.json');
let queue: Promise<unknown> = Promise.resolve();

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .sort(([left], [right]) => left.localeCompare(right)).map(([key, item]) => [key, canonical(item)]));
  return value;
}

export function idempotencyRequestHash(value: unknown) {
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

async function readLocal(): Promise<LocalRecord[]> {
  try { return JSON.parse(await readFile(file, 'utf8')) as LocalRecord[]; }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return [];
    throw error;
  }
}

async function mutateLocal<T>(operation: (records: LocalRecord[]) => T | Promise<T>) {
  const run = queue.then(async () => {
    const records = (await readLocal()).filter((record) => new Date(record.expiresAt).getTime() > Date.now());
    const result = await operation(records);
    await mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(records, null, 2), { mode: 0o600 });
    await rename(temporary, file);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function beginIdempotentRequest(input: { tenantId: string; key: string; operation: string; request: unknown; ttlMinutes?: number }): Promise<IdempotencyStart> {
  const requestHash = idempotencyRequestHash(input.request);
  const ttl = Math.min(Math.max(input.ttlMinutes || 30, 5), 1_440);
  if (postgresConfigured()) {
    const client = await postgresPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM idempotency_keys WHERE expires_at <= NOW()');
      const inserted = await client.query(`INSERT INTO idempotency_keys (tenant_id,idempotency_key,operation,request_hash,expires_at)
        VALUES ($1,$2,$3,$4,NOW()+($5 * INTERVAL '1 minute')) ON CONFLICT DO NOTHING RETURNING request_hash`,
      [input.tenantId, input.key, input.operation, requestHash, ttl]);
      if (inserted.rowCount) { await client.query('COMMIT'); return { state: 'started', requestHash }; }
      const existing = await client.query(`SELECT request_hash,response_status,response_body FROM idempotency_keys
        WHERE tenant_id=$1 AND idempotency_key=$2 AND operation=$3 FOR UPDATE`, [input.tenantId, input.key, input.operation]);
      await client.query('COMMIT');
      const row = existing.rows[0];
      if (!row || row.request_hash !== requestHash) return { state: 'conflict' };
      if (row.response_status !== null) return { state: 'replay', status: Number(row.response_status), body: row.response_body };
      return { state: 'in_progress' };
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for idempotency.');
  return mutateLocal((records) => {
    const existing = records.find((record) => record.tenantId === input.tenantId && record.key === input.key && record.operation === input.operation);
    if (!existing) {
      records.push({ tenantId: input.tenantId, key: input.key, operation: input.operation, requestHash, expiresAt: new Date(Date.now() + ttl * 60_000).toISOString() });
      return { state: 'started', requestHash } as const;
    }
    if (existing.requestHash !== requestHash) return { state: 'conflict' } as const;
    if (existing.responseStatus !== undefined) return { state: 'replay', status: existing.responseStatus, body: existing.responseBody } as const;
    return { state: 'in_progress' } as const;
  });
}

export async function completeIdempotentRequest(input: { tenantId: string; key: string; operation: string; requestHash: string; status: number; body: unknown }) {
  if (postgresConfigured()) {
    await postgresPool().query(`UPDATE idempotency_keys SET response_status=$1,response_body=$2::jsonb
      WHERE tenant_id=$3 AND idempotency_key=$4 AND operation=$5 AND request_hash=$6`,
    [input.status, JSON.stringify(input.body), input.tenantId, input.key, input.operation, input.requestHash]);
    return;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for idempotency.');
  await mutateLocal((records) => {
    const record = records.find((item) => item.tenantId === input.tenantId && item.key === input.key && item.operation === input.operation && item.requestHash === input.requestHash);
    if (record) { record.responseStatus = input.status; record.responseBody = input.body; }
  });
}
