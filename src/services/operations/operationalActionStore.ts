import 'server-only';

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';
import type { OperationalActionType } from '@/types/operational';

export interface OperationalActionRecord {
  id: string;
  tenantId: string;
  alertId: string;
  action: OperationalActionType;
  destinationQueue: 'scheduling' | 'support' | 'clinical' | 'operations';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'CLOSED';
  reason: string;
  actorId: string;
  correlationId: string;
  subjectRef?: string;
  policyVersion: string;
  createdAt: string;
  updatedAt: string;
}

const actionFile = path.join(process.cwd(), 'data', 'operations', 'actions.json');
let queue: Promise<unknown> = Promise.resolve();

export async function createOperationalAction(input: Omit<OperationalActionRecord, 'id' | 'status' | 'createdAt' | 'updatedAt'>) {
  const now = new Date().toISOString();
  const action: OperationalActionRecord = { ...input, id: randomUUID(), status: 'OPEN', createdAt: now, updatedAt: now };
  if (postgresConfigured()) {
    await postgresPool().query(
      `INSERT INTO operational_actions
       (id,tenant_id,alert_id,action_type,destination_queue,status,reason,actor_id,correlation_id,subject_ref,policy_version,created_at,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [action.id, action.tenantId, action.alertId, action.action, action.destinationQueue, action.status,
        action.reason, action.actorId, action.correlationId, action.subjectRef || null, action.policyVersion,
        action.createdAt, action.updatedAt],
    );
    return action;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for operational actions.');
  const run = queue.then(async () => {
    let actions: OperationalActionRecord[] = [];
    try { actions = JSON.parse(await readFile(actionFile, 'utf8')) as OperationalActionRecord[]; }
    catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error; }
    actions.push(action);
    await mkdir(path.dirname(actionFile), { recursive: true });
    const temporary = `${actionFile}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(actions.slice(-2_000), null, 2), { mode: 0o600 });
    await rename(temporary, actionFile);
  });
  queue = run.catch(() => undefined);
  await run;
  return action;
}

export async function listOperationalActions(tenantId: string, limit = 100) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(
      `SELECT id,tenant_id,alert_id,action_type,destination_queue,status,reason,actor_id,correlation_id,
              subject_ref,policy_version,created_at,updated_at
       FROM operational_actions WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT $2`,
      [tenantId, Math.min(limit, 500)],
    );
    return result.rows.map((row) => ({
      id: String(row.id), tenantId: String(row.tenant_id), alertId: String(row.alert_id),
      action: String(row.action_type) as OperationalActionType,
      destinationQueue: String(row.destination_queue) as OperationalActionRecord['destinationQueue'],
      status: String(row.status) as OperationalActionRecord['status'], reason: String(row.reason),
      actorId: String(row.actor_id), correlationId: String(row.correlation_id),
      subjectRef: row.subject_ref ? String(row.subject_ref) : undefined, policyVersion: String(row.policy_version),
      createdAt: new Date(String(row.created_at)).toISOString(), updatedAt: new Date(String(row.updated_at)).toISOString(),
    }));
  }
  let actions: OperationalActionRecord[] = [];
  try { actions = JSON.parse(await readFile(actionFile, 'utf8')) as OperationalActionRecord[]; }
  catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error; }
  return actions.filter((action) => action.tenantId === tenantId).sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, limit);
}
