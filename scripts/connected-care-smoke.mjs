import assert from 'node:assert/strict';

const baseUrl = process.env.ZENTRO_BASE_URL || 'http://localhost:3000';

const metadataResponse = await fetch(`${baseUrl}/api/fhir/metadata`, { headers: { Accept: 'application/fhir+json' } });
assert.equal(metadataResponse.status, 200, 'FHIR metadata must be available');
assert.match(metadataResponse.headers.get('content-type') || '', /application\/fhir\+json/);
const metadata = await metadataResponse.json();
assert.equal(metadata.resourceType, 'CapabilityStatement');
assert.equal(metadata.fhirVersion, '4.0.1');
assert.deepEqual(metadata.rest[0].resource.map((item) => item.type), ['Patient', 'RelatedPerson', 'Consent']);

for (const path of ['/api/fhir/Patient/not-authorized', '/api/fhir/RelatedPerson', '/api/fhir/Consent', '/api/guardians', '/api/integrations/status']) {
  const response = await fetch(`${baseUrl}${path}`, { redirect: 'manual' });
  assert.equal(response.status, 401, `${path} must reject unauthenticated access`);
}

console.log('Connected-care boundary smoke checks passed.');
