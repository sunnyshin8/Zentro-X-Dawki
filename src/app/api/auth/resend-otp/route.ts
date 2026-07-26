import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimit } from '@/services/rateLimit';
import { emailSchema } from '@/services/auth/authSchemas';
import { findUserByEmail, saveOtp } from '@/services/auth/authStore';
import { generateOtp, hashOtp } from '@/services/auth/authSecurity';
import { sendOtpEmail } from '@/services/auth/authMail';
import { errorCode, safeLog } from '@/services/safeLogger';

const schema = z.object({ email: emailSchema });
const genericMessage = 'If the account is awaiting verification, a new code has been sent.';

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  const ipLimited = await enforceRateLimit(request, 'auth-resend-signup-ip', 10, 15 * 60 * 1000);
  if (ipLimited) return ipLimited;
  const accountLimited = await enforceRateLimit(request, 'auth-resend-signup-account', 3, 10 * 60 * 1000, parsed.data.email);
  if (accountLimited) return accountLimited;

  try {
    const user = await findUserByEmail(parsed.data.email);
    if (!user || user.verified) return NextResponse.json({ message: genericMessage }, { headers: { 'Cache-Control': 'no-store' } });
    const otp = generateOtp();
    await saveOtp(user.email, 'signup', hashOtp(user.email, 'signup', otp));
    const delivery = await sendOtpEmail(user.email, otp, 'signup');
    return NextResponse.json({
      message: genericMessage,
      ...('developmentOtp' in delivery ? { developmentOtp: delivery.developmentOtp } : {}),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    safeLog('error', 'auth_signup_otp_resend_failed', { error_code: errorCode(error) });
    return NextResponse.json({ error: 'A new code could not be sent right now.' }, { status: 503 });
  }
}
