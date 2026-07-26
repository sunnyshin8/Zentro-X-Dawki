import { NextRequest, NextResponse } from 'next/server';

import { currentUser } from '@/services/auth/currentUser';
import { auditEvent, fetchTelehealthVerificationHistory } from '@/services/javaMicroservice';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';
import { hasDelegatedPermission } from '@/services/delegation/delegationStore';

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'patient-consultation-history', 30);
  if (limited) return limited;
  const user = await currentUser(request);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, {
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const requestedPatientId = new URL(request.url).searchParams.get('patientId') || user.id;
  if (requestedPatientId !== user.id) {
    const delegated = await hasDelegatedPermission({ tenantId: user.tenantId, ownerUserId: requestedPatientId,
      delegateUserId: user.id, permission: 'consultation_history_view' });
    if (!delegated) return NextResponse.json({ error: 'Consultation-history access is not delegated.' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const records = await fetchTelehealthVerificationHistory(requestedPatientId, 25);
    const consultations = records.map((record) => ({
      consultationId: record.verificationId,
      occurredAt: record.updatedAt || record.createdAt,
      status: record.status,
      clinicianReviewed: record.status === 'VERIFIED' || record.status === 'NEEDS_FOLLOW_UP',
      summary: record.verificationNotes || null,
      followUpRequired: record.status === 'NEEDS_FOLLOW_UP',
    }));
    auditEvent({
      eventType: 'telehealth.patient_history.viewed',
      actorId: user.id,
      actorRole: user.role,
      action: requestedPatientId === user.id ? 'view_own_consultation_history' : 'view_delegated_consultation_history',
      resourceType: 'telehealth_history',
      resourceId: requestedPatientId,
      outcome: 'success',
      metadata: JSON.stringify({ result_count: consultations.length }),
    });
    return NextResponse.json({ consultations }, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error) {
    safeLog('warn', 'patient_consultation_history_unavailable', { error_code: errorCode(error) });
    return NextResponse.json({ error: 'Consultation history is temporarily unavailable.' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '5' },
    });
  }
}
