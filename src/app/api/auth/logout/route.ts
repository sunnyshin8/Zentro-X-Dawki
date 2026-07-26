import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/services/auth/authCookie';

export async function POST() {
  const response = NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
  clearSessionCookie(response);
  return response;
}
