import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimit } from '@/services/rateLimit';
import { consumeOtp, markUserVerified, publicUser } from '@/services/auth/authStore';
import { compareOtp, createSessionToken } from '@/services/auth/authSecurity';
import { emailSchema, otpSchema } from '@/services/auth/authSchemas';
import { setSessionCookie } from '@/services/auth/authCookie';
import { markClinicianApplicationEmailVerified } from '@/services/auth/clinicianApplicationStore';
import { errorCode, safeLog } from '@/services/safeLogger';

const schema = z.object({ email: emailSchema, otp: otpSchema });

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'auth-verify', 10, 15 * 60 * 1000);
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid six-digit code.' }, { status: 400 });

  const accepted = await consumeOtp(parsed.data.email, 'signup', (hash) => compareOtp(parsed.data.email, 'signup', parsed.data.otp, hash));
  if (!accepted) return NextResponse.json({ error: 'The code is invalid or expired.' }, { status: 400 });
  const user = await markUserVerified(parsed.data.email);
  if (!user) return NextResponse.json({ error: 'Account verification failed.' }, { status: 400 });
  try {
    await markClinicianApplicationEmailVerified(user.email);
  } catch (error) {
    safeLog('warn', 'clinician_application_verification_update_failed', { error_code: errorCode(error) });
  }

  const token = createSessionToken({ sub: user.id, email: user.email, name: user.fullName, role: user.role, version: user.sessionVersion });
  const response = NextResponse.json({ user: publicUser(user) }, { headers: { 'Cache-Control': 'no-store' } });
  setSessionCookie(response, token);
  return response;
}
