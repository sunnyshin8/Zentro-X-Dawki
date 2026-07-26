import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({ status: 'alive', service: 'zentro-web', timestamp: new Date().toISOString() }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
