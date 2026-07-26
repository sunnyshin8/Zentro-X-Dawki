import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/services/auth/currentUser';
import { findUserById } from '@/services/auth/authStore';
import { hasDelegatedPermission } from '@/services/delegation/delegationStore';
import { FHIR_JSON, operationOutcome, patientResource } from '@/services/integrations/fhirR4';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const requester = await currentUser(request);
  if (!requester) return NextResponse.json(operationOutcome('login', 'Authentication required.'), { status: 401, headers: { 'Content-Type': FHIR_JSON, 'Cache-Control': 'no-store' } });
  const { id } = await context.params;
  const target = id === requester.id ? requester : await findUserById(id);
  if (!target || target.tenantId !== requester.tenantId) return NextResponse.json(operationOutcome('not-found', 'Patient not found.'), { status: 404, headers: { 'Content-Type': FHIR_JSON, 'Cache-Control': 'no-store' } });
  const delegated = id !== requester.id && await hasDelegatedPermission({ tenantId: requester.tenantId, ownerUserId: id, delegateUserId: requester.id, permission: 'care_navigation_view' });
  if (id !== requester.id && !delegated) return NextResponse.json(operationOutcome('forbidden', 'Patient access is not delegated.'), { status: 403, headers: { 'Content-Type': FHIR_JSON, 'Cache-Control': 'no-store' } });
  await recordOperationalEventSafe({ type: 'audit.recorded', tenantId: requester.tenantId, service: 'fhir-boundary',
    workflow: 'fhir_patient_read', outcome: 'succeeded', correlationId: crypto.randomUUID(), subjectRef: `user:${id}`,
    metadata: { resource: 'Patient', delegated } });
  return NextResponse.json(patientResource(target), { headers: { 'Content-Type': FHIR_JSON, 'Cache-Control': 'private, no-store' } });
}
