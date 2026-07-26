import { NextResponse } from 'next/server';

export function disabledClinicalAiResponse(capability: string) {
  return NextResponse.json({
    error: `${capability} is disabled pending clinical approval and an approved Dawki model-provider integration.`,
    code: 'CLINICAL_AI_DISABLED',
    governed_boundary: '/v1/assistant/respond',
  }, {
    status: 503,
    headers: { 'Cache-Control': 'no-store', 'Retry-After': '300' },
  });
}
