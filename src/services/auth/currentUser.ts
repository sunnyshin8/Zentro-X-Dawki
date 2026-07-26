import 'server-only';

import type { NextRequest } from 'next/server';
import { SESSION_COOKIE } from './authCookie';
import { verifySessionToken } from './authSecurity';
import { findUserById } from './authStore';

export async function currentUser(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const payload = token ? verifySessionToken(token) : null;
  const user = payload ? await findUserById(payload.sub) : null;
  if (!payload || !user || !user.verified || user.sessionVersion !== payload.version) return null;
  return user;
}
