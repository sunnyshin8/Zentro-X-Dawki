import 'server-only';

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';

export type ConsentPurpose =
  | 'care_navigation'
  | 'telehealth'
  | 'communications'
  | 'communications_email'
  | 'communications_sms'
  | 'communications_whatsapp'
  | 'health_document_storage_and_review';

export interface ConsentRecord {
  id: string;
  tenantId: string;
  userId: string;
  purpose: ConsentPurpose;
  policyVersion: string;
  status: 'granted' | 'withdrawn';
  correlationId?: string;
  occurredAt: string;
}

const file = path.join(process.cwd(), 'data', 'auth', 'consent.json');
let queue: Promise<unknown> = Promise.resolve();

async function readLocal(): Promise<ConsentRecord[]> {
  try { return JSON.parse(await readFile(file, 'utf8')) as ConsentRecord[]; }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return [];
    throw error;
  }
}

async function appendLocal(record: ConsentRecord) {
  const run = queue.then(async () => {
    const records = await readLocal();
    records.push(record);
    await mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(records, null, 2), { mode: 0o600 });
    await rename(temporary, file);
  });
  queue = run.catch(() => undefined);
  await run;
}

export async function recordConsent(input: Omit<ConsentRecord, 'id' | 'occurredAt'>) {
  const record: ConsentRecord = { ...input, id: randomUUID(), occurredAt: new Date().toISOString() };
  if (postgresConfigured()) {
    await postgresPool().query(`INSERT INTO consent_records
      (id,tenant_id,user_id,purpose,policy_version,status,correlation_id)
      VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [record.id, record.tenantId, record.userId, record.purpose, record.policyVersion, record.status, record.correlationId || null]);
    return record;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for consent persistence.');
  await appendLocal(record);
  return record;
}

export async function consentHistory(tenantId: string, userId: string) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(`SELECT id,tenant_id,user_id,purpose,policy_version,status,correlation_id,occurred_at
      FROM consent_records WHERE tenant_id=$1 AND user_id=$2 ORDER BY occurred_at DESC`, [tenantId, userId]);
    return result.rows.map((row) => ({
      id: row.id, tenantId: row.tenant_id, userId: row.user_id, purpose: row.purpose,
      policyVersion: row.policy_version, status: row.status, correlationId: row.correlation_id || undefined,
      occurredAt: new Date(row.occurred_at).toISOString(),
    })) as ConsentRecord[];
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for consent persistence.');
  return (await readLocal()).filter((record) => record.tenantId === tenantId && record.userId === userId)
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt));
}

export async function hasActiveConsent(tenantId: string, userId: string, purpose: ConsentPurpose) {
  const latest = (await consentHistory(tenantId, userId)).find((record) => record.purpose === purpose);
  return latest?.status === 'granted';
}
