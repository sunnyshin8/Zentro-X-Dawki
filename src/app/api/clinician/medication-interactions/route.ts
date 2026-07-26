import { disabledClinicalAiResponse } from '@/services/disabledClinicalAi';

export async function GET() {
  return disabledClinicalAiResponse('AI medication-interaction review');
}

export async function POST() {
  return disabledClinicalAiResponse('AI medication-interaction review');
}
