import 'server-only';

import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';
import { errorCode, safeLog } from '@/services/safeLogger';
import type { OperationalEvent, OperationalEventType, OperationalOutcome } from '@/types/operational';

const eventFile = path.join(process.cwd(), 'data', 'operations', 'events.json');
const MAX_LOCAL_EVENTS = 5_000;
let queue: Promise<unknown> = Promise.resolve();

export interface RecordOperationalEventInput {
  type: OperationalEventType;
  tenantId?: string;
  service: string;
  workflow?: string;
  outcome: OperationalOutcome;
  correlationId: string;
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  subjectRef?: string;
  attempt?: number;
  latencyMs?: number;
  errorCode?: string;
  metadata?: Record<string, string | number | boolean | null>;
  occurredAt?: string;
}

function identifier(bytes: number) {
  return randomBytes(bytes).toString('hex');
}

function normalize(input: RecordOperationalEventInput): OperationalEvent {
  return {
    id: randomUUID(),
    schemaVersion: '1.0',
    type: input.type,
    occurredAt: input.occurredAt || new Date().toISOString(),
    tenantId: input.tenantId || 'system',
    service: input.service,
    workflow: input.workflow,
    outcome: input.outcome,
    correlationId: input.correlationId,
    traceId: input.traceId || identifier(16),
    spanId: input.spanId || identifier(8),
    parentSpanId: input.parentSpanId,
    subjectRef: input.subjectRef,
    attempt: input.attempt,
    latencyMs: input.latencyMs,
    errorCode: input.errorCode,
    metadata: input.metadata || {},
  };
}

export async function recordOperationalEvent(input: RecordOperationalEventInput) {
  const event = normalize(input);
  if (postgresConfigured()) {
    await postgresPool().query(
      `INSERT INTO operational_events
       (id,schema_version,event_type,occurred_at,tenant_id,service,workflow,outcome,correlation_id,
        trace_id,span_id,parent_span_id,subject_ref,attempt,latency_ms,error_code,metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb)`,
      [event.id, event.schemaVersion, event.type, event.occurredAt, event.tenantId, event.service,
        event.workflow || null, event.outcome, event.correlationId, event.traceId, event.spanId,
        event.parentSpanId || null, event.subjectRef || null, event.attempt ?? null,
        event.latencyMs ?? null, event.errorCode || null, JSON.stringify(event.metadata)],
    );
    return event;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for operational events.');
  const run = queue.then(async () => {
    let events: OperationalEvent[] = [];
    try {
      events = JSON.parse(await readFile(eventFile, 'utf8')) as OperationalEvent[];
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
    events.push(event);
    if (events.length > MAX_LOCAL_EVENTS) events = events.slice(-MAX_LOCAL_EVENTS);
    await mkdir(path.dirname(eventFile), { recursive: true });
    const temporary = `${eventFile}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(events, null, 2), { mode: 0o600 });
    await rename(temporary, eventFile);
  });
  queue = run.catch(() => undefined);
  await run;
  return event;
}

export async function recordOperationalEventSafe(input: RecordOperationalEventInput) {
  try {
    return await recordOperationalEvent(input);
  } catch (error) {
    safeLog('warn', 'operational_event_persistence_failed', {
      event_type: input.type,
      correlation_id: input.correlationId,
      error_code: errorCode(error),
    });
    return null;
  }
}

export async function listOperationalEvents(tenantId: string, since: Date, limit = 2_000) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(
      `SELECT id,schema_version,event_type,occurred_at,tenant_id,service,workflow,outcome,
              correlation_id,trace_id,span_id,parent_span_id,subject_ref,attempt,latency_ms,error_code,metadata
       FROM operational_events
       WHERE tenant_id IN ($1, 'system') AND occurred_at >= $2
       ORDER BY occurred_at DESC LIMIT $3`,
      [tenantId, since.toISOString(), Math.min(limit, 5_000)],
    );
    return result.rows.map((row) => ({
      id: String(row.id), schemaVersion: String(row.schema_version) as '1.0', type: String(row.event_type) as OperationalEventType,
      occurredAt: new Date(String(row.occurred_at)).toISOString(), tenantId: String(row.tenant_id), service: String(row.service),
      workflow: row.workflow ? String(row.workflow) : undefined, outcome: String(row.outcome) as OperationalOutcome,
      correlationId: String(row.correlation_id), traceId: String(row.trace_id), spanId: String(row.span_id),
      parentSpanId: row.parent_span_id ? String(row.parent_span_id) : undefined,
      subjectRef: row.subject_ref ? String(row.subject_ref) : undefined,
      attempt: row.attempt === null ? undefined : Number(row.attempt), latencyMs: row.latency_ms === null ? undefined : Number(row.latency_ms),
      errorCode: row.error_code ? String(row.error_code) : undefined,
      metadata: (row.metadata || {}) as OperationalEvent['metadata'],
    }));
  }
  let events: OperationalEvent[] = [];
  try {
    events = JSON.parse(await readFile(eventFile, 'utf8')) as OperationalEvent[];
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
  }
  return events
    .filter((event) => (event.tenantId === tenantId || event.tenantId === 'system') && new Date(event.occurredAt) >= since)
    .sort((left, right) => right.occurredAt.localeCompare(left.occurredAt))
    .slice(0, Math.min(limit, 5_000));
}
