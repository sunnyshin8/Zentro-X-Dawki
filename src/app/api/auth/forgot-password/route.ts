import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimit } from '@/services/rateLimit';
import { findUserByEmail, saveOtp } from '@/services/auth/authStore';
import { generateOtp, hashOtp } from '@/services/auth/authSecurity';
import { emailSchema } from '@/services/auth/authSchemas';
import { sendOtpEmail } from '@/services/auth/authMail';
import { errorCode, safeLog } from '@/services/safeLogger';

const schema = z.object({ email: emailSchema });
const genericMessage = 'If a verified account exists, a reset code has been sent.';

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'auth-forgot-password', 5, 15 * 60 * 1000);
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  try {
    const user = await findUserByEmail(parsed.data.email);
    if (!user?.verified) return NextResponse.json({ message: genericMessage }, { headers: { 'Cache-Control': 'no-store' } });
    const otp = generateOtp();
    await saveOtp(user.email, 'reset', hashOtp(user.email, 'reset', otp));
    const delivery = await sendOtpEmail(user.email, otp, 'reset');
    return NextResponse.json({
      message: genericMessage,
      ...('developmentOtp' in delivery ? { developmentOtp: delivery.developmentOtp } : {}),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    safeLog('error', 'auth_password_reset_request_failed', { error_code: errorCode(error) });
    return NextResponse.json({ message: genericMessage }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
