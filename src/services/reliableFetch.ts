import 'server-only';

import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { errorCode, safeLog } from './safeLogger';
import { redisClient, redisConfigured } from '@/services/infrastructure/redis';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';

interface CircuitState {
  failures: number;
  openedAt?: number;
}

interface ReliableFetchOptions extends RequestInit {
  service: string;
  timeoutMs: number;
  retries?: number;
  circuitFailureThreshold?: number;
  circuitResetMs?: number;
  correlationId?: string;
}

const circuits = new Map<string, CircuitState>();

export class ServiceUnavailableError extends Error {
  constructor(
    readonly service: string,
    readonly reason: 'circuit_open' | 'timeout' | 'network_error' | 'insecure_transport_refused',
  ) {
    super(`${service} is unavailable`);
    this.name = 'ServiceUnavailableError';
  }
}

function stateFor(service: string): CircuitState {
  const existing = circuits.get(service);
  if (existing) return existing;
  const created: CircuitState = { failures: 0 };
  circuits.set(service, created);
  return created;
}

async function distributedState(service: string) {
  if (!redisConfigured()) return stateFor(service);
  try {
    const values = await (await redisClient()).hGetAll(`dawki:circuit:${service}`);
    return { failures: Number(values.failures || 0), openedAt: values.openedAt ? Number(values.openedAt) : undefined };
  } catch {
    return stateFor(service);
  }
}

async function clearState(service: string, state: CircuitState) {
  state.failures = 0;
  state.openedAt = undefined;
  if (redisConfigured()) {
    try { await (await redisClient()).del(`dawki:circuit:${service}`); } catch { /* local fallback remains */ }
  }
}

async function recordFailure(service: string, state: CircuitState, threshold: number, resetMs: number) {
  state.failures += 1;
  if (state.failures >= threshold) state.openedAt = Date.now();
  if (redisConfigured()) {
    try {
      const redis = await redisClient();
      const key = `dawki:circuit:${service}`;
      const failures = await redis.hIncrBy(key, 'failures', 1);
      if (failures >= threshold) await redis.hSet(key, 'openedAt', String(Date.now()));
      await redis.pExpire(key, resetMs);
      state.failures = failures;
    } catch { /* local circuit still protects this instance */ }
  }
}

export async function reliableFetch(url: string, options: ReliableFetchOptions): Promise<Response> {
  const requireTransportEncryption = process.env.NODE_ENV === 'production'
    && process.env.ZENTRO_LOCAL_CONTAINER_VALIDATION !== 'true';
  if (requireTransportEncryption && new URL(url).protocol !== 'https:') {
    throw new ServiceUnavailableError(options.service, 'insecure_transport_refused');
  }
  const {
    service,
    timeoutMs,
    retries = 0,
    circuitFailureThreshold = 3,
    circuitResetMs = 15_000,
    correlationId,
    ...init
  } = options;
  const resolvedCorrelationId = correlationId || randomUUID();
  const traceId = createHash('sha256').update(resolvedCorrelationId).digest('hex').slice(0, 32);
  const spanId = randomBytes(8).toString('hex');
  const startedAt = Date.now();
  const method = init.method || 'GET';
  const headers = new Headers(init.headers);
  headers.set('X-Correlation-ID', resolvedCorrelationId);
  headers.set('traceparent', `00-${traceId}-${spanId}-01`);
  await recordOperationalEventSafe({
    type: 'service.call.started', service, outcome: 'started', correlationId: resolvedCorrelationId,
    traceId, spanId, metadata: { method },
  });
  const state = await distributedState(service);
  const now = Date.now();
  if (state.openedAt && now - state.openedAt < circuitResetMs) {
    await recordOperationalEventSafe({
      type: 'service.circuit.open', service, outcome: 'failed', correlationId: resolvedCorrelationId,
      traceId, spanId, latencyMs: Date.now() - startedAt, errorCode: 'circuit_open', metadata: { method },
    });
    throw new ServiceUnavailableError(service, 'circuit_open');
  }
  if (state.openedAt) {
    await clearState(service, state);
  }

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, { ...init, headers, signal: controller.signal });
      if (response.status >= 500) {
        await recordFailure(service, state, circuitFailureThreshold, circuitResetMs);
        safeLog('warn', 'outbound_service_failure', {
          service,
          attempt,
          correlation_id: correlationId,
          error_code: `http_${response.status}`,
        });
        if (attempt < retries) {
          await recordOperationalEventSafe({
            type: 'service.call.retry', service, outcome: 'degraded', correlationId: resolvedCorrelationId,
            traceId, spanId, attempt: attempt + 1, errorCode: `http_${response.status}`, metadata: { method },
          });
          await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
          continue;
        }
        await recordOperationalEventSafe({
          type: 'service.call.failed', service, outcome: 'failed', correlationId: resolvedCorrelationId,
          traceId, spanId, attempt, latencyMs: Date.now() - startedAt, errorCode: `http_${response.status}`,
          metadata: { method },
        });
        return response;
      }
      await clearState(service, state);
      await recordOperationalEventSafe({
        type: 'service.call.completed', service, outcome: 'succeeded', correlationId: resolvedCorrelationId,
        traceId, spanId, attempt, latencyMs: Date.now() - startedAt, metadata: { method, status: response.status },
      });
      return response;
    } catch (error) {
      await recordFailure(service, state, circuitFailureThreshold, circuitResetMs);
      safeLog('warn', 'outbound_service_failure', {
        service,
        attempt,
        correlation_id: correlationId,
        error_code: errorCode(error),
      });
      if (attempt >= retries) {
        const reason = error instanceof Error && error.name === 'AbortError' ? 'timeout' : 'network_error';
        await recordOperationalEventSafe({
          type: 'service.call.failed', service, outcome: 'failed', correlationId: resolvedCorrelationId,
          traceId, spanId, attempt, latencyMs: Date.now() - startedAt, errorCode: reason, metadata: { method },
        });
        throw new ServiceUnavailableError(
          service,
          reason,
        );
      }
      await recordOperationalEventSafe({
        type: 'service.call.retry', service, outcome: 'degraded', correlationId: resolvedCorrelationId,
        traceId, spanId, attempt: attempt + 1, errorCode: errorCode(error), metadata: { method },
      });
      await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new ServiceUnavailableError(service, 'network_error');
}

export function resetCircuitsForTesting() {
  circuits.clear();
}
