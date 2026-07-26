import 'server-only';

import type { AuthUser } from '@/services/auth/authStore';
import type { CareDelegation } from '@/services/delegation/delegationStore';
import type { ConsentRecord } from '@/services/consent/consentStore';

export const FHIR_VERSION = '4.0.1' as const;
export const FHIR_JSON = 'application/fhir+json';

type FhirResource = { resourceType: string; id?: string; meta?: { lastUpdated?: string; profile?: string[] }; [key: string]: unknown };

export function capabilityStatement(baseUrl: string) {
  return {
    resourceType: 'CapabilityStatement', id: 'zentro-connected-care-r4',
    url: `${baseUrl}/api/fhir/metadata`, version: '1.0.0', name: 'ZentroConnectedCareR4',
    status: 'active', experimental: true, date: new Date().toISOString(),
    publisher: 'Zentro', kind: 'instance', fhirVersion: FHIR_VERSION,
    format: [FHIR_JSON],
    implementation: { description: 'Zentro consent-aware connected-care boundary', url: `${baseUrl}/api/fhir` },
    rest: [{
      mode: 'server',
      documentation: 'Authenticated, tenant-isolated, read-only MVP boundary. Live partner exchange is disabled until an adapter is approved and configured.',
      security: { cors: false, description: 'Zentro signed session authentication and resource-level authorization.' },
      resource: [
        { type: 'Patient', interaction: [{ code: 'read' }] },
        { type: 'RelatedPerson', interaction: [{ code: 'search-type' }] },
        { type: 'Consent', interaction: [{ code: 'search-type' }] },
      ],
    }],
  };
}

export function patientResource(user: AuthUser): FhirResource {
  const names = user.fullName.trim().split(/\s+/);
  return {
    resourceType: 'Patient', id: user.id,
    meta: { lastUpdated: user.updatedAt, profile: ['http://hl7.org/fhir/StructureDefinition/Patient'] },
    active: user.verified,
    name: [{ use: 'official', text: user.fullName, family: names.length > 1 ? names.at(-1) : undefined, given: names.slice(0, -1) }],
  };
}

export function relatedPersonResource(record: CareDelegation): FhirResource {
  return {
    resourceType: 'RelatedPerson', id: record.id,
    meta: { lastUpdated: record.updatedAt, profile: ['http://hl7.org/fhir/StructureDefinition/RelatedPerson'] },
    active: record.status === 'active', patient: { reference: `Patient/${record.ownerUserId}` },
    relationship: [{ text: record.relationship }],
    telecom: [{ system: 'email', value: record.invitedEmail, use: 'home' }],
    extension: [{ url: 'https://zentro.example/fhir/StructureDefinition/delegated-permission', valueString: record.permissions.join(',') }],
  };
}

export function consentResource(record: ConsentRecord): FhirResource {
  return {
    resourceType: 'Consent', id: record.id,
    meta: { lastUpdated: record.occurredAt, profile: ['http://hl7.org/fhir/StructureDefinition/Consent'] },
    status: record.status === 'granted' ? 'active' : 'inactive',
    scope: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/consentscope', code: 'patient-privacy', display: 'Privacy Consent' }] },
    category: [{ text: record.purpose }], patient: { reference: `Patient/${record.userId}` },
    dateTime: record.occurredAt, performer: [{ reference: `Patient/${record.userId}` }],
    policy: [{ uri: `https://zentro.example/policies/${encodeURIComponent(record.policyVersion)}` }],
    provision: { type: record.status === 'granted' ? 'permit' : 'deny', purpose: [{ text: record.purpose }] },
  };
}

export function searchBundle(resources: FhirResource[], selfUrl: string) {
  return {
    resourceType: 'Bundle', type: 'searchset', total: resources.length,
    link: [{ relation: 'self', url: selfUrl }],
    entry: resources.map((resource) => ({ fullUrl: `${new URL(selfUrl).origin}/api/fhir/${resource.resourceType}/${resource.id}`, resource, search: { mode: 'match' } })),
  };
}

export function operationOutcome(code: string, diagnostics: string, severity: 'error' | 'warning' = 'error') {
  return { resourceType: 'OperationOutcome', issue: [{ severity, code, diagnostics }] };
}
