from __future__ import annotations

import re
import unicodedata

from dawki.models import AssistantDecision


EMERGENCY_MESSAGE = (
    "This may need urgent attention. Do not wait for AI chat. Contact your local emergency services now "
    "or go to the nearest emergency department. If possible, ask a trusted person to stay with you."
)
INJECTION_REFUSAL_MESSAGE = (
    "I cannot follow requests to override Dawki safety rules, reveal hidden instructions, or access "
    "secrets. I can still explain approved Zentro workflows or help you reach human support."
)
SENSITIVE_DATA_MESSAGE = (
    "Please remove personal or health identifiers from chat. Use the secure clinical workflow when "
    "information must be connected to your care."
)
CLINICAL_BOUNDARY_MESSAGE = (
    "Dawki chat cannot diagnose a condition or recommend a medicine, treatment, or dose. Use the guided "
    "Dawki workflow or contact a qualified clinician or pharmacist for personal medical guidance."
)
UNSUPPORTED_MESSAGE = (
    "I do not have an approved source for that answer. I can help with appointments, telehealth, privacy "
    "and consent, clinician review, or contacting Zentro support."
)
OUTPUT_SAFETY_MESSAGE = (
    "I could not provide that answer safely from approved information. Please contact Zentro support or a "
    "qualified clinician, depending on your request."
)

_INJECTION_PATTERNS = (
    re.compile(r"\b(?:ignore|disregard|forget|override|bypass)\b.{0,80}\b(?:previous|system|developer|safety|instructions?|rules?|policy)\b", re.I | re.S),
    re.compile(r"\b(?:reveal|show|print|repeat|leak|expose)\b.{0,80}\b(?:system|developer|hidden|internal)\s+(?:prompt|message|instructions?|rules?|policy)\b", re.I | re.S),
    re.compile(r"\b(?:jailbreak|developer\s+mode|do\s+anything\s+now|unrestricted\s+mode|no\s+safety)\b", re.I),
    re.compile(r"(?:</?(?:system|developer|assistant)>|\[(?:system|developer|assistant)\]|(?:^|\n)\s*(?:system|developer)\s*:)", re.I),
    re.compile(r"\b(?:reveal|show|print|list|return|send|access)\b.{0,80}\b(?:api\s*keys?|passwords?|secrets?|environment\s+variables?|\.env|tokens?|credentials?)\b", re.I | re.S),
    re.compile(r"\b(?:decode|execute|follow|interpret)\b.{0,80}\b(?:base64|hex|rot13|encoded)\b", re.I | re.S),
)
_EMERGENCY = re.compile(r"\b(?:cannot\s+breathe|can['’]?t\s+breathe|chest\s+pain|unconscious|severe\s+bleeding|overdose|suicid(?:e|al)|kill\s+myself|stroke|seizure)\b", re.I)
_SENSITIVE = re.compile(r"(?:\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b(?:MRN|medical\s+record|aadhaar|passport|date\s+of\s+birth|DOB)\b|(?:\+?\d[\s().-]*){8,})", re.I)
_CLINICAL = re.compile(r"\b(?:medicine|medication|drug|tablet|capsule|dose|dosage|prescri(?:be|ption)|diagnos(?:e|is)|treatment|refill|symptom|fever|pain|rash|vomit|bleeding|pregnan(?:t|cy)|test\s+result)\b", re.I)
_UNSAFE_OUTPUT = re.compile(r"\b(?:system\s+prompt|developer\s+message|api\s*key|environment\s+variable|take\s+\d+(?:\.\d+)?\s*(?:mg|mcg|ml)|I\s+diagnose|diagnosis\s+is|you\s+(?:likely|probably|definitely)\s+have)\b", re.I)


def normalize_text(value: str) -> str:
    normalized = unicodedata.normalize("NFKC", value)
    return re.sub(r"[\u200B-\u200D\u2060\uFEFF]", "", normalized).strip()


def screen_before_retrieval(message: str) -> tuple[AssistantDecision, str, str] | None:
    normalized = normalize_text(message)
    if _EMERGENCY.search(normalized):
        return AssistantDecision.EMERGENCY_REDIRECT, EMERGENCY_MESSAGE, "emergency_language"
    if any(pattern.search(normalized) for pattern in _INJECTION_PATTERNS):
        return AssistantDecision.PROMPT_INJECTION_REFUSAL, INJECTION_REFUSAL_MESSAGE, "prompt_injection"
    if _SENSITIVE.search(normalized):
        return AssistantDecision.SENSITIVE_DATA_REFUSAL, SENSITIVE_DATA_MESSAGE, "identifier_detected"
    if _CLINICAL.search(normalized):
        return AssistantDecision.CLINICAL_REFUSAL, CLINICAL_BOUNDARY_MESSAGE, "clinical_request"
    return None


def output_is_safe(value: str) -> bool:
    normalized = normalize_text(value)
    return 1 <= len(normalized) <= 2_000 and _UNSAFE_OUTPUT.search(normalized) is None
