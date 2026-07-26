import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, clearSessionCookie } from '@/services/auth/authCookie';
import { verifySessionToken } from '@/services/auth/authSecurity';
import { findUserById, publicUser } from '@/services/auth/authStore';

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const payload = token ? verifySessionToken(token) : null;
  const user = payload ? await findUserById(payload.sub) : null;
  if (!payload || !user || !user.verified || user.sessionVersion !== payload.version) {
    const response = NextResponse.json({ user: null }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    if (token) clearSessionCookie(response);
    return response;
  }
  return NextResponse.json({ user: publicUser(user) }, { headers: { 'Cache-Control': 'no-store' } });
}
