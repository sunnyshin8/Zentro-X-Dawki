import 'server-only';

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';

export const delegationPermissions = [
  'appointments_manage',
  'telehealth_join',
  'consultation_history_view',
  'care_navigation_view',
] as const;
export type DelegationPermission = typeof delegationPermissions[number];
export type DelegationStatus = 'pending' | 'active' | 'revoked' | 'declined';

export interface CareDelegation {
  id: string;
  tenantId: string;
  ownerUserId: string;
  delegateUserId?: string;
  invitedEmail: string;
  relationship: string;
  permissions: DelegationPermission[];
  status: DelegationStatus;
  createdAt: string;
  updatedAt: string;
}

const storeFile = path.join(process.cwd(), 'data', 'auth', 'delegations.json');
let queue: Promise<unknown> = Promise.resolve();

async function readLocal(): Promise<CareDelegation[]> {
  try { return JSON.parse(await readFile(storeFile, 'utf8')) as CareDelegation[]; }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return [];
    throw error;
  }
}

async function mutateLocal<T>(operation: (records: CareDelegation[]) => T | Promise<T>) {
  const run = queue.then(async () => {
    const records = await readLocal();
    const result = await operation(records);
    await mkdir(path.dirname(storeFile), { recursive: true });
    const temporary = `${storeFile}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(records, null, 2), { mode: 0o600 });
    await rename(temporary, storeFile);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

function fromRow(row: Record<string, unknown>): CareDelegation {
  return {
    id: String(row.id), tenantId: String(row.tenant_id), ownerUserId: String(row.owner_user_id),
    delegateUserId: row.delegate_user_id ? String(row.delegate_user_id) : undefined,
    invitedEmail: String(row.invited_email), relationship: String(row.relationship),
    permissions: row.permissions as DelegationPermission[], status: String(row.status) as DelegationStatus,
    createdAt: new Date(String(row.created_at)).toISOString(), updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

export async function listCareDelegations(tenantId: string, userId: string, email: string) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(`SELECT * FROM care_delegations
      WHERE tenant_id=$1 AND (owner_user_id=$2 OR delegate_user_id=$2 OR invited_email=$3)
      ORDER BY updated_at DESC`, [tenantId, userId, email.toLowerCase()]);
    return result.rows.map(fromRow);
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for delegation persistence.');
  return (await readLocal()).filter((record) => record.tenantId === tenantId
    && (record.ownerUserId === userId || record.delegateUserId === userId || record.invitedEmail === email.toLowerCase()));
}

export async function createCareDelegation(input: {
  tenantId: string; ownerUserId: string; ownerEmail: string; invitedEmail: string;
  relationship: string; permissions: DelegationPermission[];
}) {
  const invitedEmail = input.invitedEmail.trim().toLowerCase();
  if (invitedEmail === input.ownerEmail.trim().toLowerCase()) throw new Error('self_delegation');
  const record: CareDelegation = {
    id: randomUUID(), tenantId: input.tenantId, ownerUserId: input.ownerUserId,
    invitedEmail, relationship: input.relationship.trim(), permissions: [...new Set(input.permissions)],
    status: 'pending', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  if (postgresConfigured()) {
    const client = await postgresPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${input.tenantId}:${input.ownerUserId}`]);
      const activeRows = await client.query(`SELECT id FROM care_delegations
        WHERE tenant_id=$1 AND owner_user_id=$2 AND status IN ('pending','active') FOR UPDATE`, [input.tenantId, input.ownerUserId]);
      if (activeRows.rowCount !== null && activeRows.rowCount >= 3) throw new Error('delegation_limit');
      const duplicate = await client.query(`SELECT 1 FROM care_delegations WHERE tenant_id=$1 AND owner_user_id=$2
        AND invited_email=$3 AND status IN ('pending','active')`, [input.tenantId, input.ownerUserId, invitedEmail]);
      if (duplicate.rowCount) throw new Error('delegation_exists');
      await client.query(`INSERT INTO care_delegations
        (id,tenant_id,owner_user_id,invited_email,relationship,permissions,status,created_at,updated_at)
        VALUES ($1,$2,$3,$4,$5,$6::jsonb,'pending',$7,$7)`,
      [record.id, record.tenantId, record.ownerUserId, record.invitedEmail, record.relationship, JSON.stringify(record.permissions), record.createdAt]);
      await client.query('COMMIT');
      return record;
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for delegation persistence.');
  return mutateLocal((records) => {
    const active = records.filter((item) => item.tenantId === input.tenantId && item.ownerUserId === input.ownerUserId
      && ['pending', 'active'].includes(item.status));
    if (active.length >= 3) throw new Error('delegation_limit');
    if (active.some((item) => item.invitedEmail === invitedEmail)) throw new Error('delegation_exists');
    records.push(record);
    return record;
  });
}

export async function changeCareDelegation(input: {
  tenantId: string; id: string; actorUserId: string; actorEmail: string;
  action: 'accept' | 'decline' | 'revoke';
}) {
  const email = input.actorEmail.trim().toLowerCase();
  const nextStatus: DelegationStatus = input.action === 'accept' ? 'active' : input.action === 'decline' ? 'declined' : 'revoked';
  const apply = (record: CareDelegation) => {
    if (input.action === 'revoke') {
      if (record.ownerUserId !== input.actorUserId || !['pending', 'active'].includes(record.status)) throw new Error('not_authorized');
    } else if (record.invitedEmail !== email || record.status !== 'pending') throw new Error('not_authorized');
    record.status = nextStatus;
    if (input.action === 'accept') record.delegateUserId = input.actorUserId;
    record.updatedAt = new Date().toISOString();
    return record;
  };
  if (postgresConfigured()) {
    const client = await postgresPool().connect();
    try {
      await client.query('BEGIN');
      const result = await client.query('SELECT * FROM care_delegations WHERE id=$1 AND tenant_id=$2 FOR UPDATE', [input.id, input.tenantId]);
      if (!result.rows[0]) throw new Error('not_found');
      const changed = apply(fromRow(result.rows[0]));
      await client.query(`UPDATE care_delegations SET status=$1,delegate_user_id=$2,updated_at=$3 WHERE id=$4`,
        [changed.status, changed.delegateUserId || null, changed.updatedAt, changed.id]);
      await client.query('COMMIT');
      return changed;
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for delegation persistence.');
  return mutateLocal((records) => {
    const record = records.find((item) => item.id === input.id && item.tenantId === input.tenantId);
    if (!record) throw new Error('not_found');
    return apply(record);
  });
}

export async function hasDelegatedPermission(input: {
  tenantId: string; ownerUserId: string; delegateUserId: string; permission: DelegationPermission;
}) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(`SELECT 1 FROM care_delegations WHERE tenant_id=$1 AND owner_user_id=$2
      AND delegate_user_id=$3 AND status='active' AND permissions ? $4 LIMIT 1`,
    [input.tenantId, input.ownerUserId, input.delegateUserId, input.permission]);
    return Boolean(result.rowCount);
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for delegation persistence.');
  return (await readLocal()).some((record) => record.tenantId === input.tenantId && record.ownerUserId === input.ownerUserId
    && record.delegateUserId === input.delegateUserId && record.status === 'active' && record.permissions.includes(input.permission));
}
