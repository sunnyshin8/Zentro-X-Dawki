import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimit } from '@/services/rateLimit';
import { consumeOtp, replacePassword } from '@/services/auth/authStore';
import { compareOtp, hashPassword } from '@/services/auth/authSecurity';
import { emailSchema, otpSchema, passwordSchema } from '@/services/auth/authSchemas';

const schema = z.object({ email: emailSchema, otp: otpSchema, password: passwordSchema });

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'auth-reset-password', 10, 15 * 60 * 1000);
  if (limited) return limited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Check the code and new password requirements.' }, { status: 400 });
  const accepted = await consumeOtp(parsed.data.email, 'reset', (hash) => compareOtp(parsed.data.email, 'reset', parsed.data.otp, hash));
  if (!accepted) return NextResponse.json({ error: 'The code is invalid or expired.' }, { status: 400 });
  const password = await hashPassword(parsed.data.password);
  const user = await replacePassword(parsed.data.email, password.hash, password.salt);
  if (!user) return NextResponse.json({ error: 'Password reset failed.' }, { status: 400 });
  return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
}
