const required = ['SECURITY_INCIDENT_COMMANDER', 'PRIVACY_INCIDENT_LEAD', 'CLINICAL_SAFETY_INCIDENT_LEAD', 'INFRASTRUCTURE_RECOVERY_LEAD', 'LEGAL_BREACH_COUNSEL'];
const missing = required.filter((name) => !process.env[name]?.trim() || /^(?:todo|tbd|example|change-me)/i.test(process.env[name].trim()));
if (missing.length) throw new Error(`Named operational owners are missing: ${missing.join(', ')}`);
console.log('Named incident and recovery ownership is configured.');
