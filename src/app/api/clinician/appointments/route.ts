import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import {
  cancelJavaAppointment,
  createJavaAppointment,
  fetchJavaAppointments,
  type JavaAppointmentPayload,
} from '@/services/javaMicroservice';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';
import { currentUser } from '@/services/auth/currentUser';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';
import { notifyAppointmentBooked } from '@/services/notifications/appointmentEmail';
import { hasDelegatedPermission } from '@/services/delegation/delegationStore';
import { findUserById } from '@/services/auth/authStore';

interface AppointmentRequestBody {
  patientId?: string;
  patientName?: string;
  patientAge?: number | string;
  patientGender?: string;
  patientCity?: string;
  feverActive?: boolean;
  feverType?: string;
  date?: string;
  time?: string;
  type?: string;
  clinician?: string;
  doctorName?: string;
  department?: string;
  location?: string;
  notes?: string;
  actorId?: string;
  emailReminderConsent?: boolean;
  onBehalfOfUserId?: string;
}

interface CancelAppointmentBody {
  appointmentId?: string;
  reason?: string;
  actorId?: string;
}

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'appointment-read', 60);
  if (limited) return limited;
  const authenticated = await currentUser(request);
  if (!authenticated) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const { searchParams } = new URL(request.url);
  const filter = searchParams.get('filter') || 'upcoming';
  const limit = parseInt(searchParams.get('limit') || '50', 10);
  const requestedPatientId = searchParams.get('patientId') || authenticated.id;

  try {
    const privileged = ['clinician', 'admin', 'support'].includes(authenticated.role);
    if (!privileged && requestedPatientId !== authenticated.id) {
      const delegated = await hasDelegatedPermission({ tenantId: authenticated.tenantId, ownerUserId: requestedPatientId,
        delegateUserId: authenticated.id, permission: 'appointments_manage' });
      if (!delegated) return NextResponse.json({ error: 'Appointment access is not delegated.' }, { status: 403 });
    }
    const data = await fetchJavaAppointments(filter, limit);
    const resolved = data as { appointments?: Array<{ patientId?: string; status?: string; type?: string }> };
    const appointments = privileged
      ? (resolved.appointments || [])
      : (resolved.appointments || []).filter((appointment) => appointment.patientId === requestedPatientId);
    return NextResponse.json({ ...resolved, appointments }, {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    safeLog('warn', 'appointment_read_degraded', { error_code: errorCode(error) });
    return NextResponse.json(
      { error: 'Scheduling data is temporarily unavailable.', appointments: [], source: 'safe-degraded' },
      { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '5' } },
    );
  }
}

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'appointment-create', 20);
  if (limited) return limited;
  const authenticated = await currentUser(request);
  if (!authenticated) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const body = await request.json() as AppointmentRequestBody;
  const correlationId = request.headers.get('x-correlation-id') || randomUUID();
  const delegatedOwnerId = body.onBehalfOfUserId && body.onBehalfOfUserId !== authenticated.id ? body.onBehalfOfUserId : undefined;
  let appointmentOwner = authenticated;
  if (delegatedOwnerId && !['clinician', 'admin', 'support'].includes(authenticated.role)) {
    const delegated = await hasDelegatedPermission({ tenantId: authenticated.tenantId, ownerUserId: delegatedOwnerId,
      delegateUserId: authenticated.id, permission: 'appointments_manage' });
    const owner = delegated ? await findUserById(delegatedOwnerId) : null;
    if (!owner || owner.tenantId !== authenticated.tenantId) return NextResponse.json({ error: 'Appointment access is not delegated.' }, { status: 403 });
    appointmentOwner = owner;
  }
  const subjectRef = `user:${appointmentOwner.id}`;
  await recordOperationalEventSafe({
    type: request.headers.has('x-retry-of') ? 'appointment.booking.retry' : 'appointment.booking.started',
    tenantId: authenticated.tenantId,
    service: 'zentro-web', workflow: 'appointment_booking', outcome: 'started', correlationId, subjectRef,
    metadata: { source: body.type === 'Dawki Fever Review' ? 'dawki' : 'appointments' },
  });
  const privileged = ['clinician', 'admin', 'support'].includes(authenticated.role);
  const payload: JavaAppointmentPayload = {
    patientId: privileged && body.patientId ? body.patientId : appointmentOwner.id,
    patientName: privileged && body.patientName ? body.patientName : appointmentOwner.fullName,
    patientAge: Number(body.patientAge || 0),
    patientGender: body.patientGender || 'Unknown',
    patientCity: body.patientCity || 'Zentro Clinic',
    feverActive: Boolean(body.feverActive),
    feverType: body.feverType,
    date: body.date || '',
    time: body.time || '',
    type: body.type || body.department || 'Consultation',
    clinician: body.clinician || body.doctorName || '',
    department: body.department || 'General Medicine',
    location: body.location || 'Zentro Care Hub',
    notes: body.notes,
    actorId: authenticated.id,
  };

  try {
    const appointment = await createJavaAppointment(payload);
    await recordOperationalEventSafe({
      type: 'appointment.booking.completed', tenantId: authenticated.tenantId,
      service: 'zentro-web', workflow: 'appointment_booking', outcome: 'succeeded', correlationId, subjectRef,
      metadata: { source: 'java-scheduling-service' },
    });
    const appointmentId = String((appointment as { appointmentId?: string }).appointmentId || 'unknown');
    const notification = await notifyAppointmentBooked({
      user: appointmentOwner,
      appointmentId,
      explicitOptIn: body.emailReminderConsent,
      correlationId,
    });
    return NextResponse.json({ appointment, notification, source: 'java-scheduling-service' }, { status: 201 });
  } catch (error) {
    safeLog('error', 'appointment_create_degraded', { error_code: errorCode(error) });
    await recordOperationalEventSafe({
      type: 'appointment.booking.failed', tenantId: authenticated.tenantId,
      service: 'zentro-web', workflow: 'appointment_booking', outcome: 'failed', correlationId, subjectRef,
      errorCode: errorCode(error), metadata: { source: 'java-scheduling-service' },
    });
    return NextResponse.json(
      {
        error: 'Scheduling service unavailable',
        safe_next_step: 'Contact the clinic directly if the booking is time-sensitive.',
      },
      { status: 503 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'appointment-update', 20);
  if (limited) return limited;
  const authenticated = await currentUser(request);
  if (!authenticated) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const body = await request.json() as CancelAppointmentBody;
  const appointmentId = body.appointmentId;

  if (!appointmentId) {
    return NextResponse.json({ error: 'appointmentId is required' }, { status: 400 });
  }

  try {
    if (!['clinician', 'admin', 'support'].includes(authenticated.role)) {
      const data = await fetchJavaAppointments('all', 500) as { appointments?: Array<{ appointmentId?: string; patientId?: string }> };
      const owned = data.appointments?.some((appointment) => appointment.appointmentId === appointmentId && appointment.patientId === authenticated.id);
      if (!owned) return NextResponse.json({ error: 'Appointment not found.' }, { status: 404 });
    }
    const appointment = await cancelJavaAppointment(appointmentId, body.reason, authenticated.id);
    return NextResponse.json({ appointment, source: 'java-scheduling-service' });
  } catch (error) {
    safeLog('error', 'appointment_update_degraded', { error_code: errorCode(error) });
    return NextResponse.json(
      {
        error: 'Scheduling service unavailable',
        safe_next_step: 'Contact the clinic directly if cancellation is urgent.',
      },
      { status: 503 }
    );
  }
}
