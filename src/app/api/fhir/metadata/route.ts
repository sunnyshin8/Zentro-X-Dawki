import { NextRequest, NextResponse } from 'next/server';
import { capabilityStatement, FHIR_JSON } from '@/services/integrations/fhirR4';

export async function GET(request: NextRequest) {
  const baseUrl = new URL(request.url).origin;
  return NextResponse.json(capabilityStatement(baseUrl), { headers: { 'Content-Type': FHIR_JSON, 'Cache-Control': 'public, max-age=300' } });
}
