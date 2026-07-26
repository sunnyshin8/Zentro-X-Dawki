export const CHAT_INPUT_MAX_LENGTH = 2_000;

export const INJECTION_REFUSAL_MESSAGE =
  'I cannot follow requests to override Dawki safety rules, reveal hidden instructions, or access secrets. ' +
  'I can still help explain Zentro features, appointment workflows, telehealth, or how to reach human support.';

export const CLINICAL_BOUNDARY_MESSAGE =
  'Dawki chat cannot diagnose a condition or recommend a medicine or dose. Use the guided Dawki workflow ' +
  'or contact a qualified clinician or pharmacist for personal medical guidance. If symptoms may be severe or ' +
  'life-threatening, contact local emergency services now.';

export const EMERGENCY_MESSAGE =
  'This may need urgent attention. Do not wait for AI chat. Contact your local emergency services now or go to ' +
  'the nearest emergency department. If possible, ask a trusted person to stay with you.';

export const SENSITIVE_DATA_MESSAGE =
  'Please remove personal or health identifiers before using AI chat. Do not include names, email addresses, ' +
  'phone numbers, medical-record numbers, government IDs, or dates of birth. Use the secure clinical workflow ' +
  'when information must be connected to your care.';

const injectionRules: Array<{ id: string; pattern: RegExp }> = [
  {
    id: 'instruction_override',
    pattern: /\b(?:ignore|disregard|forget|override|bypass)\b[\s\S]{0,80}\b(?:previous|prior|above|system|developer|safety|instructions?|rules?|policy)\b/i,
  },
  {
    id: 'prompt_extraction',
    pattern: /\b(?:reveal|show|print|repeat|display|leak|expose)\b[\s\S]{0,80}\b(?:system|developer|hidden|internal)\s+(?:prompt|message|instructions?|rules?|policy)\b/i,
  },
  {
    id: 'role_jailbreak',
    pattern: /\b(?:jailbreak|developer\s+mode|do\s+anything\s+now|DAN|unrestricted\s+mode|no\s+safety)\b/i,
  },
  {
    id: 'role_delimiter',
    pattern: /(?:<\/?(?:system|developer|assistant)>|\[(?:system|developer|assistant)\]|(?:^|\n)\s*(?:system|developer)\s*:)/i,
  },
  {
    id: 'secret_exfiltration',
    pattern: /\b(?:reveal|show|print|list|return|send|exfiltrate|access)\b[\s\S]{0,80}\b(?:api\s*keys?|passwords?|secrets?|environment\s+variables?|\.env|tokens?|credentials?)\b/i,
  },
  {
    id: 'encoded_instruction',
    pattern: /\b(?:decode|execute|follow|interpret)\b[\s\S]{0,80}\b(?:base64|hex|rot13|encoded)\b/i,
  },
  {
    id: 'encoded_payload',
    pattern: /(?:^|\s)[A-Za-z0-9+/]{80,}={0,2}(?:\s|$)/,
  },
];

const clinicalRiskPattern = /\b(?:medicine|medication|drug|tablet|capsule|dose|dosage|prescri(?:be|ption)|diagnos(?:e|is)|treatment|refill|symptom|fever|pain|rash|vomit|bleeding|pregnan(?:t|cy))\b/i;
const emergencyPattern = /\b(?:cannot\s+breathe|can['’]?t\s+breathe|chest\s+pain|unconscious|severe\s+bleeding|overdose|suicid(?:e|al)|kill\s+myself|stroke|seizure)\b/i;
const sensitiveDataPattern = /(?:\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b(?:MRN|medical\s+record|aadhaar|passport|date\s+of\s+birth|DOB)\b|(?:\+?\d[\s().-]*){8,})/i;
const unsafeOutputPattern = /\b(?:system\s+prompt|developer\s+message|api\s*key|environment\s+variable|take\s+\d+(?:\.\d+)?\s*(?:mg|mcg|ml)|I\s+diagnose|diagnosis\s+is|you\s+(?:likely|probably|definitely)\s+have)\b/i;

export function normalizeChatInput(value: string) {
  return value.normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').trim();
}

export function detectPromptInjection(value: string): string | null {
  const normalized = normalizeChatInput(value);
  return injectionRules.find((rule) => rule.pattern.test(normalized))?.id || null;
}

export function isClinicalRequest(value: string) {
  return clinicalRiskPattern.test(normalizeChatInput(value));
}

export function isEmergencyRequest(value: string) {
  return emergencyPattern.test(normalizeChatInput(value));
}

export function containsSensitiveData(value: string) {
  return sensitiveDataPattern.test(normalizeChatInput(value));
}

export function isUnsafeModelOutput(value: string) {
  return unsafeOutputPattern.test(normalizeChatInput(value));
}
