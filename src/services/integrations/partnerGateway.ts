import 'server-only';

import { randomUUID } from 'node:crypto';
import { secretValue } from '@/services/infrastructure/secrets';
import { reliableFetch } from '@/services/reliableFetch';
import { FHIR_JSON, FHIR_VERSION } from '@/services/integrations/fhirR4';

export const partnerKinds = ['ehr', 'lab', 'telehealth'] as const;
export type PartnerKind = typeof partnerKinds[number];
const allowedResources = new Set(['Patient', 'RelatedPerson', 'Consent', 'Appointment', 'Encounter', 'Observation', 'DiagnosticReport']);

const variables: Record<PartnerKind, { url: string; token: string; approved: string }> = {
  ehr: { url: 'EHR_INTEGRATION_URL', token: 'EHR_INTEGRATION_TOKEN', approved: 'EHR_INTEGRATION_APPROVED' },
  lab: { url: 'LAB_INTEGRATION_URL', token: 'LAB_INTEGRATION_TOKEN', approved: 'LAB_INTEGRATION_APPROVED' },
  telehealth: { url: 'TELEHEALTH_INTEGRATION_URL', token: 'TELEHEALTH_INTEGRATION_TOKEN', approved: 'TELEHEALTH_INTEGRATION_APPROVED' },
};

function configuration(kind: PartnerKind) {
  const names = variables[kind];
  const url = process.env[names.url]?.trim();
  const token = secretValue(names.token);
  const approved = process.env[names.approved] === 'true';
  let secure = false;
  try { secure = Boolean(url && new URL(url).protocol === 'https:'); } catch { secure = false; }
  const ready = Boolean(approved && url && token && (process.env.NODE_ENV !== 'production' || secure));
  const state = ready ? 'ready' : !approved ? 'disabled' : 'misconfigured';
  return { kind, url, token, approved, secure, ready, state } as const;
}

export function partnerIntegrationStatuses() {
  return partnerKinds.map((kind) => {
    const config = configuration(kind);
    return {
      kind, state: config.state, approved: config.approved, transportSecure: config.secure,
      endpointConfigured: Boolean(config.url), credentialConfigured: Boolean(config.token),
      standard: `FHIR R4 ${FHIR_VERSION}`, mode: 'explicit_bundle_exchange',
    };
  });
}

export function validateExchangeBundle(value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('invalid_bundle');
  const bundle = value as { resourceType?: unknown; type?: unknown; entry?: unknown };
  if (bundle.resourceType !== 'Bundle' || !['batch', 'transaction', 'collection'].includes(String(bundle.type))) throw new Error('invalid_bundle');
  if (!Array.isArray(bundle.entry) || bundle.entry.length < 1 || bundle.entry.length > 100) throw new Error('invalid_bundle');
  for (const entry of bundle.entry) {
    const resourceType = (entry as { resource?: { resourceType?: unknown } })?.resource?.resourceType;
    if (typeof resourceType !== 'string' || !allowedResources.has(resourceType)) throw new Error('unsupported_resource');
  }
  return bundle;
}

export async function exchangeFhirBundle(kind: PartnerKind, rawBundle: unknown, correlationId: string = randomUUID()) {
  const config = configuration(kind);
  if (!config.ready || !config.url || !config.token) throw new Error(`integration_${config.state}`);
  const bundle = validateExchangeBundle(rawBundle);
  const response = await reliableFetch(`${config.url.replace(/\/$/, '')}/fhir`, {
    service: `${kind}-integration`, method: 'POST', timeoutMs: 5_000, retries: 0,
    circuitFailureThreshold: 3, circuitResetMs: 30_000, correlationId,
    headers: { 'Content-Type': FHIR_JSON, Accept: FHIR_JSON, Authorization: `Bearer ${config.token}` },
    body: JSON.stringify(bundle),
  });
  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('json') ? await response.json() : null;
  if (!response.ok) throw new Error(`partner_http_${response.status}`);
  return { status: response.status, resource: body, correlationId };
}

export async function probePartner(kind: PartnerKind) {
  const config = configuration(kind);
  if (!config.ready || !config.url || !config.token) return { kind, reachable: false, state: config.state };
  try {
    const response = await reliableFetch(`${config.url.replace(/\/$/, '')}/fhir/metadata`, {
      service: `${kind}-integration`, method: 'GET', timeoutMs: 2_000, retries: 1,
      headers: { Accept: FHIR_JSON, Authorization: `Bearer ${config.token}` },
    });
    return { kind, reachable: response.ok, state: response.ok ? 'available' : 'degraded', httpStatus: response.status };
  } catch { return { kind, reachable: false, state: 'degraded' }; }
}
