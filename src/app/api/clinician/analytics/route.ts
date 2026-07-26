import { disabledClinicalAiResponse } from '@/services/disabledClinicalAi';

export async function GET() {
  return disabledClinicalAiResponse('Clinical generative-AI analytics');
}
