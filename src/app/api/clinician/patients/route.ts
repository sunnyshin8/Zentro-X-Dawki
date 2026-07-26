import { NextRequest, NextResponse } from 'next/server';
import patientsData from '@/data/patients-database.json';
import { currentUser } from '@/services/auth/currentUser';
import { canAccessPrototypeClinicalData } from '@/services/auth/prototypeClinicalAccess';

export async function GET(request: NextRequest) {
  const user = await currentUser(request);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, {
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  if (!canAccessPrototypeClinicalData(user)) {
    return NextResponse.json({ error: 'This prototype patient directory is restricted.' }, {
      status: 403,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  return NextResponse.json({ patients: patientsData.patients }, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
