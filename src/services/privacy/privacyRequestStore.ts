import 'server-only';

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';

export type PrivacyRequestType = 'access' | 'correction' | 'erasure';
export type PrivacyRequestStatus = 'RECEIVED' | 'PENDING_IDENTITY_VERIFICATION' | 'IN_REVIEW'
  | 'COMPLETED' | 'PARTIALLY_COMPLETED' | 'REJECTED';

export interface PrivacyRequestRecord {
  id: string;
  tenantId: string;
  userId: string;
  requestType: PrivacyRequestType;
  status: PrivacyRequestStatus;
  policyVersion: string;
  dueAt: string;
  completedAt?: string;
  decisionReasonCode?: string;
  createdAt: string;
  updatedAt: string;
}

const file = path.join(process.cwd(), 'data', 'auth', 'privacy-requests.json');
let queue: Promise<unknown> = Promise.resolve();

async function readLocal() {
  try { return JSON.parse(await readFile(file, 'utf8')) as PrivacyRequestRecord[]; }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return [];
    throw error;
  }
}

export async function createPrivacyRequest(input: {
  tenantId: string;
  userId: string;
  requestType: PrivacyRequestType;
  policyVersion: string;
}) {
  const now = new Date();
  const record: PrivacyRequestRecord = {
    id: randomUUID(), tenantId: input.tenantId, userId: input.userId,
    requestType: input.requestType,
    status: input.requestType === 'erasure' ? 'PENDING_IDENTITY_VERIFICATION' : 'RECEIVED',
    policyVersion: input.policyVersion,
    dueAt: new Date(now.getTime() + 30 * 24 * 60 * 60_000).toISOString(),
    createdAt: now.toISOString(), updatedAt: now.toISOString(),
  };
  if (postgresConfigured()) {
    await postgresPool().query(`INSERT INTO privacy_requests
      (id,tenant_id,user_id,request_type,status,policy_version,due_at,created_at,updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [record.id, record.tenantId, record.userId, record.requestType, record.status,
      record.policyVersion, record.dueAt, record.createdAt, record.updatedAt]);
    return record;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for privacy requests.');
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
  return record;
}

export async function listPrivacyRequests(tenantId: string, userId: string) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(`SELECT * FROM privacy_requests
      WHERE tenant_id=$1 AND user_id=$2 ORDER BY created_at DESC`, [tenantId, userId]);
    return result.rows.map((row) => ({
      id: String(row.id), tenantId: String(row.tenant_id), userId: String(row.user_id),
      requestType: String(row.request_type) as PrivacyRequestType,
      status: String(row.status) as PrivacyRequestStatus, policyVersion: String(row.policy_version),
      dueAt: new Date(String(row.due_at)).toISOString(),
      completedAt: row.completed_at ? new Date(String(row.completed_at)).toISOString() : undefined,
      decisionReasonCode: row.decision_reason_code ? String(row.decision_reason_code) : undefined,
      createdAt: new Date(String(row.created_at)).toISOString(), updatedAt: new Date(String(row.updated_at)).toISOString(),
    })) as PrivacyRequestRecord[];
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for privacy requests.');
  return (await readLocal()).filter((record) => record.tenantId === tenantId && record.userId === userId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}
