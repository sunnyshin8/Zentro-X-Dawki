import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { clearRateLimit, enforceRateLimit } from '@/services/rateLimit';
import { findUserByEmail, publicUser } from '@/services/auth/authStore';
import { createSessionToken, verifyPassword } from '@/services/auth/authSecurity';
import { emailSchema } from '@/services/auth/authSchemas';
import { setSessionCookie } from '@/services/auth/authCookie';

const schema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });

export async function POST(request: NextRequest) {
  const clientLimited = await enforceRateLimit(request, 'auth-login-client', 50, 15 * 60 * 1000);
  if (clientLimited) return clientLimited;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  const accountLimited = await enforceRateLimit(
    request,
    'auth-login-account',
    10,
    15 * 60 * 1000,
    parsed.data.email,
  );
  if (accountLimited) return accountLimited;

  const user = await findUserByEmail(parsed.data.email);
  const valid = user ? await verifyPassword(parsed.data.password, user.passwordSalt, user.passwordHash) : false;
  if (!user || !valid) return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  if (!user.verified) return NextResponse.json({ error: 'Verify your email before signing in.', verificationRequired: true }, { status: 403 });

  await clearRateLimit(request, 'auth-login-account', parsed.data.email);
  const token = createSessionToken({ sub: user.id, email: user.email, name: user.fullName, role: user.role, version: user.sessionVersion });
  const response = NextResponse.json({ user: publicUser(user) }, { headers: { 'Cache-Control': 'no-store' } });
  setSessionCookie(response, token);
  return response;
}
