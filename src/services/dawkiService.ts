import 'server-only';

import type {
  DawkiAssistantRequest,
  DawkiAssistantResponse,
  DawkiFeverEvaluationRequest,
  DawkiFeverEvaluationResponse,
} from '@/types/dawki';
import { reliableFetch, ServiceUnavailableError } from '@/services/reliableFetch';
import { z } from 'zod';

const DAWKI_SERVICE_URL = process.env.DAWKI_SERVICE_URL || 'http://localhost:8082';
const DAWKI_TIMEOUT_MS = Number(process.env.DAWKI_SERVICE_TIMEOUT_MS || 3000);

export class DawkiServiceError extends Error {
  constructor(
    message: string,
    readonly status: number = 503,
  ) {
    super(message);
    this.name = 'DawkiServiceError';
  }
}

export async function evaluateDawkiFever(
  payload: DawkiFeverEvaluationRequest,
): Promise<DawkiFeverEvaluationResponse> {
  try {
    const response = await reliableFetch(`${DAWKI_SERVICE_URL}/v1/fever/evaluate`, {
      service: 'dawki-workflow',
      timeoutMs: DAWKI_TIMEOUT_MS,
      retries: 0,
      correlationId: payload.correlation_id,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Correlation-ID': payload.correlation_id || '',
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    if (!response.ok) {
      const detail = response.status === 422 ? 'Dawki rejected invalid intake data.' : 'Dawki is unavailable.';
      throw new DawkiServiceError(detail, response.status);
    }

    return await response.json() as DawkiFeverEvaluationResponse;
  } catch (error) {
    if (error instanceof DawkiServiceError) throw error;
    if (error instanceof ServiceUnavailableError && error.reason === 'timeout') {
      throw new DawkiServiceError('Dawki timed out while evaluating the intake.', 504);
    }
    throw new DawkiServiceError('Dawki could not evaluate the intake.', 503);
  }
}

const assistantResponseSchema = z.object({
  correlation_id: z.string().uuid(),
  decision: z.enum([
    'emergency_redirect',
    'prompt_injection_refusal',
    'sensitive_data_refusal',
    'clinical_refusal',
    'knowledge_response',
    'unsupported_refusal',
    'output_safety_refusal',
  ]),
  response: z.string().min(1).max(2_000),
  citations: z.array(z.object({
    document_id: z.string().min(1),
    document_version: z.string().min(1),
    title: z.string().min(1),
    section: z.string().min(1),
    source_uri: z.string().min(1),
  }).strict()),
  retrieval: z.object({
    query_hash: z.string().regex(/^[a-f0-9]{64}$/),
    retrieval_result: z.enum(['skipped_by_safety', 'matched', 'no_match']),
    knowledge_version: z.string().min(1),
    document_ids: z.array(z.string().min(1)),
  }).strict(),
  model: z.object({
    provider: z.literal('none'),
    model_version: z.string().min(1),
    prompt_version: z.string().min(1),
    output_schema_version: z.string().min(1),
    mode: z.literal('disabled'),
    validated: z.boolean(),
  }).strict(),
  safety_checks: z.array(z.string().min(1)),
  disclaimer: z.string().min(1),
  audit: z.object({
    event_type: z.string(),
    actor_id: z.string(),
    actor_role: z.string(),
    action: z.string(),
    resource_type: z.string(),
    resource_id: z.string(),
    outcome: z.string(),
    correlation_id: z.string(),
    metadata: z.record(z.string(), z.unknown()),
    occurred_at: z.string(),
  }).passthrough(),
}).strict();

export async function requestDawkiAssistant(
  payload: DawkiAssistantRequest,
): Promise<DawkiAssistantResponse> {
  try {
    const response = await reliableFetch(`${DAWKI_SERVICE_URL}/v1/assistant/respond`, {
      service: 'dawki-assistant',
      timeoutMs: DAWKI_TIMEOUT_MS,
      retries: 0,
      correlationId: payload.correlation_id,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Correlation-ID': payload.correlation_id,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new DawkiServiceError(
        response.status === 422 ? 'Dawki rejected the assistant request.' : 'Dawki assistant is unavailable.',
        response.status,
      );
    }
    const parsed = assistantResponseSchema.safeParse(await response.json());
    if (!parsed.success || !parsed.data.model.validated) {
      throw new DawkiServiceError('Dawki returned an invalid or unvalidated response.', 502);
    }
    return parsed.data as DawkiAssistantResponse;
  } catch (error) {
    if (error instanceof DawkiServiceError) throw error;
    if (error instanceof ServiceUnavailableError && error.reason === 'timeout') {
      throw new DawkiServiceError('Dawki timed out while processing the request.', 504);
    }
    throw new DawkiServiceError('Dawki assistant could not process the request.', 503);
  }
}
