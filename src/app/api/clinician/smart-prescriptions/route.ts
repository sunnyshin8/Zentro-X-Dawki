import { disabledClinicalAiResponse } from '@/services/disabledClinicalAi';

export async function GET() {
  return disabledClinicalAiResponse('AI-generated prescriptions');
}

export async function POST() {
  return disabledClinicalAiResponse('AI-generated prescriptions');
}
