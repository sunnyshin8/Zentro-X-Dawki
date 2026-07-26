import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import {
  createTelehealthVerification,
  fetchTelehealthVerification,
  updateTelehealthVerification,
} from '@/services/javaMicroservice';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';
import { currentUser } from '@/services/auth/currentUser';
import { hasActiveConsent } from '@/services/consent/consentStore';

const createSchema = z.object({
  journeyId: z.string().uuid(),
  correlationId: z.string().uuid(),
  patientId: z.string().trim().min(1).max(128),
  risk: z.enum(['routine', 'elevated', 'urgent', 'emergency']),
  rulesetVersion: z.string().trim().min(1).max(128),
  clinicalReviewId: z.string().trim().min(1).max(64).optional(),
  roomName: z.string().trim().min(6).max(128).regex(/^[A-Za-z0-9-]+$/),
  actorId: z.string().trim().min(1).max(128).optional(),
});

const updateSchema = z.object({
  verificationId: z.string().trim().min(1).max(64),
  status: z.enum(['IN_CONSULTATION', 'VERIFIED', 'NEEDS_FOLLOW_UP']),
  clinicianId: z.string().trim().min(1).max(128),
  verificationNotes: z.string().trim().max(2000).optional(),
  actorId: z.string().trim().min(1).max(128).optional(),
});

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'telehealth-verification-read', 60);
  if (limited) return limited;
  const authenticated = await currentUser(request);
  if (!authenticated) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  if (authenticated.role === 'patient' && !await hasActiveConsent(authenticated.tenantId, authenticated.id, 'telehealth')) {
    return NextResponse.json({ error: 'Active telehealth consent is required.' }, { status: 403 });
  }
  const verificationId = new URL(request.url).searchParams.get('verificationId');
  if (!verificationId) {
    return NextResponse.json({ error: 'verificationId is required.' }, { status: 400 });
  }

  try {
    const verification = await fetchTelehealthVerification(verificationId);
    const privileged = ['clinician', 'admin', 'support'].includes(authenticated.role);
    if (!privileged && verification.patientId !== authenticated.id) {
      return NextResponse.json({ error: 'Verification not found.' }, { status: 404 });
    }
    return NextResponse.json({ verification }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    safeLog('warn', 'telehealth_verification_read_unavailable', { error_code: errorCode(error) });
    return NextResponse.json(
      { error: 'Verification is temporarily unavailable. Please retry shortly.' },
      { status: 503, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } },
    );
  }
}

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'telehealth-verification-create', 15);
  if (limited) return limited;
  const authenticated = await currentUser(request);
  if (!authenticated) return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid telehealth verification request.' }, { status: 400 });
  }
  if (parsed.data.risk === 'emergency') {
    return NextResponse.json({
      error: 'Emergency journeys must not wait for video verification.',
      safe_next_step: 'Contact local emergency services or go to the nearest emergency department now.',
    }, { status: 409 });
  }
  if (!await hasActiveConsent(authenticated.tenantId, authenticated.id, 'telehealth')) {
    return NextResponse.json({ error: 'Active telehealth consent is required.' }, { status: 403 });
  }

  try {
    const verification = await createTelehealthVerification({
      ...parsed.data,
      patientId: authenticated.id,
      actorId: authenticated.id,
    });
    return NextResponse.json({ verification }, { status: 201 });
  } catch (error) {
    safeLog('warn', 'telehealth_verification_create_unavailable', {
      correlation_id: parsed.data.correlationId,
      error_code: errorCode(error),
    });
    return NextResponse.json(
      { error: 'Could not create verification safely. No verification was recorded; please retry.' },
      { status: 503, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'telehealth-verification-update', 30);
  if (limited) return limited;
  const authenticated = await currentUser(request);
  if (!authenticated || !['clinician', 'admin'].includes(authenticated.role)) {
    return NextResponse.json({ error: 'Clinician access required.' }, { status: 403 });
  }
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid telehealth verification update.' }, { status: 400 });
  }

  const { verificationId, ...payload } = parsed.data;
  payload.clinicianId = authenticated.id;
  payload.actorId = authenticated.id;
  if ((payload.status === 'VERIFIED' || payload.status === 'NEEDS_FOLLOW_UP') && !payload.verificationNotes) {
    return NextResponse.json({ error: 'A clinician note is required to complete verification.' }, { status: 400 });
  }

  try {
    return NextResponse.json({
      verification: await updateTelehealthVerification(verificationId, payload),
    });
  } catch (error) {
    safeLog('warn', 'telehealth_verification_update_unavailable', { error_code: errorCode(error) });
    return NextResponse.json(
      { error: 'Verification was not updated. Please retry before making a clinical decision.' },
      { status: 503, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } },
    );
  }
}
