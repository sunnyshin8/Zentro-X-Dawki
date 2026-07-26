import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE } from '@/services/auth/authCookie';
import { verifySessionToken } from '@/services/auth/authSecurity';
import { findUserById } from '@/services/auth/authStore';

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const payload = token ? verifySessionToken(token) : null;
  const user = payload ? await findUserById(payload.sub) : null;
  const validSession = payload && user && user.verified && user.sessionVersion === payload.version;
  const isApi = request.nextUrl.pathname.startsWith('/api/');

  if (!validSession) {
    if (isApi) return NextResponse.json({ error: 'Authentication required.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    const login = new URL('/login', request.url);
    login.searchParams.set('next', `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(login);
  }

  const appointmentApi = request.nextUrl.pathname.startsWith('/api/clinician/appointments');
  const reviewApi = request.nextUrl.pathname.startsWith('/api/dawki/reviews');
  const verificationOutcome = request.nextUrl.pathname.startsWith('/api/dawki/telehealth-verifications')
    && request.method === 'PATCH';
  const clinicianOnly = request.nextUrl.pathname.startsWith('/clinician')
    || (request.nextUrl.pathname.startsWith('/api/clinician') && !appointmentApi)
    || reviewApi
    || verificationOutcome;
  if (clinicianOnly && !['clinician', 'admin'].includes(user.role)) {
    if (isApi) return NextResponse.json({ error: 'Clinician access required.' }, { status: 403, headers: { 'Cache-Control': 'no-store' } });
    return NextResponse.redirect(new URL('/dashboard?error=clinician_access_required', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/appointments/:path*',
    '/telehealth/:path*',
    '/dawki/:path*',
    '/guardians/:path*',
    '/privacy/:path*',
    '/health-records/:path*',
    '/clinician/:path*',
    '/api/clinician/:path*',
    '/api/dawki/:path*',
    '/api/telehealth/:path*',
    '/api/health-records/:path*',
  ],
};
