import 'server-only';

export const VENDOR_POLICY_VERSION = 'dawki-vendor-policy-v1';

export function googleAiPolicyStatus() {
  const paidProcessorTermsConfirmed = process.env.AI_VENDOR_MODE === 'paid_non_clinical'
    && process.env.VENDOR_GOOGLE_DPA_CONFIRMED === 'true';
  return {
    allowed: false,
    configuredForPaidProcessorTerms: paidProcessorTermsConfirmed,
    reason: 'External Gemini processing remains disabled because this health application can be accessed by minors and clinical-use restrictions have not been contractually cleared.',
    policyVersion: VENDOR_POLICY_VERSION,
  } as const;
}

export function clinicalGenerativeAiAllowed() {
  return false;
}
