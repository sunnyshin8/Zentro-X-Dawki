import 'server-only';

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';

interface JourneyRecord {
  id: string;
  tenantId: string;
  userId: string;
  workflow: string;
  state: string;
  risk?: string;
  rulesetVersion?: string;
  correlationId: string;
  context: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

const file = path.join(process.cwd(), 'data', 'auth', 'journeys.json');
let queue: Promise<unknown> = Promise.resolve();

export async function persistJourney(input: Omit<JourneyRecord, 'createdAt' | 'updatedAt'>) {
  if (postgresConfigured()) {
    await postgresPool().query(`INSERT INTO dawki_journeys
      (id,tenant_id,user_id,workflow,state,risk,ruleset_version,correlation_id,context)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)
      ON CONFLICT (correlation_id) DO UPDATE SET state=EXCLUDED.state,risk=EXCLUDED.risk,ruleset_version=EXCLUDED.ruleset_version,context=EXCLUDED.context,updated_at=NOW()`,
    [input.id, input.tenantId, input.userId, input.workflow, input.state, input.risk || null, input.rulesetVersion || null, input.correlationId, JSON.stringify(input.context)]);
    return;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for journey persistence.');
  const run = queue.then(async () => {
    let records: JourneyRecord[] = [];
    try { records = JSON.parse(await readFile(file, 'utf8')) as JourneyRecord[]; }
    catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error; }
    const now = new Date().toISOString();
    const index = records.findIndex((record) => record.correlationId === input.correlationId);
    const record = { ...input, createdAt: index >= 0 ? records[index].createdAt : now, updatedAt: now };
    if (index >= 0) records[index] = record; else records.push(record);
    await mkdir(path.dirname(file), { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(records, null, 2), { mode: 0o600 });
    await rename(temporary, file);
  });
  queue = run.catch(() => undefined);
  await run;
}

export async function userOwnsJourney(journeyId: string, tenantId: string, userId: string) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(
      'SELECT 1 FROM dawki_journeys WHERE id=$1 AND tenant_id=$2 AND user_id=$3 LIMIT 1',
      [journeyId, tenantId, userId],
    );
    return result.rowCount === 1;
  }
  if (process.env.NODE_ENV === 'production') return false;
  try {
    const records = JSON.parse(await readFile(file, 'utf8')) as JourneyRecord[];
    return records.some((record) =>
      record.id === journeyId && record.tenantId === tenantId && record.userId === userId,
    );
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return false;
    throw error;
  }
}

export async function listUserJourneys(tenantId: string, userId: string) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(`SELECT id,workflow,state,risk,ruleset_version,correlation_id,context,created_at,updated_at
      FROM dawki_journeys WHERE tenant_id=$1 AND user_id=$2 ORDER BY created_at DESC`, [tenantId, userId]);
    return result.rows.map((row) => ({
      id: String(row.id), workflow: String(row.workflow), state: String(row.state),
      risk: row.risk ? String(row.risk) : undefined,
      rulesetVersion: row.ruleset_version ? String(row.ruleset_version) : undefined,
      correlationId: String(row.correlation_id), context: row.context as Record<string, unknown>,
      createdAt: new Date(String(row.created_at)).toISOString(), updatedAt: new Date(String(row.updated_at)).toISOString(),
    }));
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for journey export.');
  try {
    const records = JSON.parse(await readFile(file, 'utf8')) as JourneyRecord[];
    return records.filter((record) => record.tenantId === tenantId && record.userId === userId)
      .map(({ tenantId: _tenantId, userId: _userId, ...record }) => {
        void _tenantId; void _userId; return record;
      }).sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return [];
    throw error;
  }
}
