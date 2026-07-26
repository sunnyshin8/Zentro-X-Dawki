import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/services/auth/currentUser';
import { consentHistory } from '@/services/consent/consentStore';
import { consentResource, FHIR_JSON, operationOutcome, searchBundle } from '@/services/integrations/fhirR4';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';

export async function GET(request: NextRequest) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json(operationOutcome('login', 'Authentication required.'), { status: 401, headers: { 'Content-Type': FHIR_JSON, 'Cache-Control': 'no-store' } });
  const records = await consentHistory(user.tenantId, user.id);
  await recordOperationalEventSafe({ type: 'audit.recorded', tenantId: user.tenantId, service: 'fhir-boundary',
    workflow: 'fhir_consent_search', outcome: 'succeeded', correlationId: crypto.randomUUID(), subjectRef: `user:${user.id}`,
    metadata: { resource: 'Consent', result_count: records.length } });
  return NextResponse.json(searchBundle(records.map(consentResource), request.url), { headers: { 'Content-Type': FHIR_JSON, 'Cache-Control': 'private, no-store' } });
}
