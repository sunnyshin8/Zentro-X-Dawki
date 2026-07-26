import 'server-only';

export type DawkiDeploymentMode = 'prototype' | 'shadow' | 'patient';

function deploymentMode(): DawkiDeploymentMode {
  const configured = process.env.DAWKI_DEPLOYMENT_MODE;
  return configured === 'shadow' || configured === 'patient' ? configured : 'prototype';
}

function configured(value: string | undefined) {
  return Boolean(value?.trim());
}

export function pilotPolicyStatus() {
  const mode = deploymentMode();
  const paused = process.env.DAWKI_PILOT_PAUSED === 'true';
  const checks = {
    clinicalApproval: configured(process.env.DAWKI_CLINICAL_APPROVAL_VERSION),
    clinicalOwner: configured(process.env.DAWKI_CLINICAL_OWNER),
    operationsOwner: configured(process.env.DAWKI_OPERATIONS_OWNER),
    privacyOwner: configured(process.env.DAWKI_PRIVACY_OWNER),
    pilotTenant: configured(process.env.DAWKI_PILOT_TENANT_ID),
    escalationContact: configured(process.env.DAWKI_ESCALATION_CONTACT),
    retentionPolicyApproval: process.env.DATA_RETENTION_POLICY_APPROVED === 'true',
    vendorReviewApproval: process.env.VENDOR_REVIEW_APPROVED === 'true',
    encryptionControls: process.env.ENCRYPTION_CONTROLS_CONFIRMED === 'true',
    indiaComplianceReview: process.env.INDIA_COMPLIANCE_REVIEW_APPROVED === 'true',
    privacyContact: configured(process.env.PRIVACY_CONTACT_EMAIL),
  };
  const missingRequirements = Object.entries(checks).filter(([, ready]) => !ready).map(([name]) => name);
  const patientActivationReady = !paused && missingRequirements.length === 0;
  return {
    mode,
    paused,
    checks,
    missingRequirements,
    patientActivationReady,
    workflowAcceptingNewIntakes: !paused && mode !== 'shadow' && (mode !== 'patient' || patientActivationReady),
    status: paused ? 'paused' : mode === 'patient' && !patientActivationReady ? 'blocked' : mode,
    policyVersion: 'dawki-pilot-gate-v1',
  } as const;
}

export function pilotGateForUser(user: { email: string; role: string; tenantId: string }) {
  const policy = pilotPolicyStatus();
  if (policy.paused) {
    return { allowed: false, status: 503, reason: 'Dawki intake is temporarily paused by operations.' };
  }
  if (policy.mode === 'shadow') {
    const demoEmail = (process.env.DEMO_CLINICIAN_EMAIL || 'hemalrtntest@gmail.com').toLowerCase();
    const authorized = user.email.toLowerCase() === demoEmail && ['clinician', 'admin'].includes(user.role);
    return authorized
      ? { allowed: true, status: 200, reason: 'Authorized shadow-mode evaluator.' }
      : { allowed: false, status: 403, reason: 'Dawki is currently restricted to a clinician-led shadow evaluation.' };
  }
  if (policy.mode === 'patient' && !policy.patientActivationReady) {
    return { allowed: false, status: 503, reason: 'Patient activation requirements are incomplete.' };
  }
  if (policy.mode === 'patient' && user.tenantId !== process.env.DAWKI_PILOT_TENANT_ID?.trim()) {
    return { allowed: false, status: 403, reason: 'This account is outside the approved Dawki pilot tenant.' };
  }
  return { allowed: true, status: 200, reason: `${policy.mode} mode is available.` };
}
