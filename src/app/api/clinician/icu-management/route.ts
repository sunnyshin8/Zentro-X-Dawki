import { disabledClinicalAiResponse } from '@/services/disabledClinicalAi';

export async function GET() {
  return disabledClinicalAiResponse('AI-assisted ICU management');
}

export async function POST() {
  return disabledClinicalAiResponse('AI-assisted ICU management');
}
