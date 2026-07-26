from __future__ import annotations

from datetime import UTC, datetime
from enum import StrEnum
from typing import Any, Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, model_validator


class WorkflowType(StrEnum):
    FEVER_INTAKE = "fever_intake"
    APPOINTMENT_BOOKING = "appointment_booking"
    SUPPORT_ESCALATION = "support_escalation"
    PLATFORM_ASSISTANCE = "platform_assistance"


class JourneyState(StrEnum):
    CREATED = "created"
    CONSENTED = "consented"
    SCREENED = "screened"
    NEEDS_INFORMATION = "needs_information"
    CLINICIAN_REVIEW = "clinician_review"
    ACTION_READY = "action_ready"
    ESCALATED = "escalated"
    CLOSED = "closed"


class RiskLevel(StrEnum):
    ROUTINE = "routine"
    ELEVATED = "elevated"
    URGENT = "urgent"
    EMERGENCY = "emergency"


class ActionType(StrEnum):
    REQUEST_INFORMATION = "request_information"
    OFFER_APPOINTMENT = "offer_appointment"
    QUEUE_CLINICIAN_REVIEW = "queue_clinician_review"
    SHOW_EMERGENCY_INSTRUCTIONS = "show_emergency_instructions"
    ALERT_CLINICAL_TEAM = "alert_clinical_team"
    ROUTE_SUPPORT = "route_support"


class Consent(BaseModel):
    granted: bool
    policy_version: str = Field(min_length=1, max_length=64)
    purposes: list[str] = Field(default_factory=lambda: ["care_navigation"])
    captured_at: datetime = Field(default_factory=lambda: datetime.now(UTC))

    @model_validator(mode="after")
    def require_care_navigation(self) -> Consent:
        if self.granted and "care_navigation" not in self.purposes:
            raise ValueError("granted consent must include the care_navigation purpose")
        return self


class FeverIntake(BaseModel):
    age_years: float | None = Field(default=None, ge=0, le=130)
    temperature_c: float | None = Field(default=None, ge=30, le=45)
    temperature_f: float | None = Field(default=None, ge=86, le=113)
    temperature_method: Literal["oral", "ear", "forehead", "armpit", "rectal", "unknown"] = "unknown"
    duration_hours: int | None = Field(default=None, ge=0, le=24 * 90)
    symptoms: list[str] = Field(default_factory=list, max_length=40)
    symptom_progression: Literal["improving", "unchanged", "worsening", "unknown"] = "unknown"
    pulse_bpm: float | None = Field(default=None, ge=20, le=250)
    respiratory_rate: float | None = Field(default=None, ge=5, le=80)
    systolic_bp: float | None = Field(default=None, ge=50, le=260)
    diastolic_bp: float | None = Field(default=None, ge=20, le=180)
    oxygen_saturation: float | None = Field(default=None, ge=50, le=100)
    pain_score: float | None = Field(default=None, ge=0, le=10)
    breathing_difficulty: bool = False
    confusion_or_unresponsive: bool = False
    seizure: bool = False
    unable_to_keep_fluids: bool = False
    stiff_neck: bool = False
    non_blanching_rash: bool = False
    pregnant: bool = False
    immunocompromised: bool = False

    @model_validator(mode="after")
    def normalize_temperature(self) -> FeverIntake:
        if self.temperature_f is not None:
            converted = (self.temperature_f - 32) * 5 / 9
            if self.temperature_c is not None and abs(self.temperature_c - converted) > 0.2:
                raise ValueError("temperature_f and temperature_c do not represent the same reading")
            self.temperature_c = round(converted, 2)
        return self


class FeverEvaluationRequest(BaseModel):
    journey_id: UUID = Field(default_factory=uuid4)
    correlation_id: UUID = Field(default_factory=uuid4)
    actor_id: str = Field(min_length=1, max_length=128)
    consent: Consent
    intake: FeverIntake


class RuleMatch(BaseModel):
    rule_id: str
    reason: str
    risk: RiskLevel


class RecommendedAction(BaseModel):
    action: ActionType
    requires_human: bool
    message: str


class ImmediateActionPlan(BaseModel):
    model_version: str
    basis: str = "deterministic_safety_rules"
    title: str
    steps: list[str]
    clinician_review_required: bool
    warning: str


class MLSignal(BaseModel):
    model_version: str
    mode: str = "shadow"
    target: str
    high_acuity_probability: float = Field(ge=0, le=1)
    risk_band: str
    threshold: float = Field(ge=0, le=1)
    missing_features: list[str]
    approved_for_clinical_use: bool = False
    affects_patient_action: bool = False
    warning: str


class AuditEnvelope(BaseModel):
    event_type: str
    actor_id: str
    actor_role: str = "patient"
    action: str
    resource_type: str = "dawki_journey"
    resource_id: str
    outcome: str
    correlation_id: str
    metadata: dict[str, Any]
    occurred_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class FeverEvaluationResponse(BaseModel):
    journey_id: UUID
    correlation_id: UUID
    workflow: WorkflowType = WorkflowType.FEVER_INTAKE
    previous_state: JourneyState
    state: JourneyState
    risk: RiskLevel
    ruleset_version: str
    matched_rules: list[RuleMatch]
    actions: list[RecommendedAction]
    immediate_action: ImmediateActionPlan
    ml_signal: MLSignal | None = None
    disclaimer: str
    audit: AuditEnvelope


class AssistantDecision(StrEnum):
    EMERGENCY_REDIRECT = "emergency_redirect"
    PROMPT_INJECTION_REFUSAL = "prompt_injection_refusal"
    SENSITIVE_DATA_REFUSAL = "sensitive_data_refusal"
    CLINICAL_REFUSAL = "clinical_refusal"
    KNOWLEDGE_RESPONSE = "knowledge_response"
    UNSUPPORTED_REFUSAL = "unsupported_refusal"
    OUTPUT_SAFETY_REFUSAL = "output_safety_refusal"


class AssistantRequest(BaseModel):
    correlation_id: UUID = Field(default_factory=uuid4)
    actor_id: str = Field(min_length=1, max_length=128)
    message: str = Field(min_length=1, max_length=2_000)
    purpose: Literal["platform_navigation"] = "platform_navigation"
    locale: str = Field(default="en-IN", min_length=2, max_length=16)


class KnowledgeCitation(BaseModel):
    document_id: str
    document_version: str
    title: str
    section: str
    source_uri: str


class RetrievalTrace(BaseModel):
    query_hash: str
    retrieval_result: Literal["skipped_by_safety", "matched", "no_match"]
    knowledge_version: str
    document_ids: list[str]


class ModelTrace(BaseModel):
    provider: Literal["none"] = "none"
    model_version: str = "deterministic-retrieval-v1"
    prompt_version: str = "dawki-assistant-policy-v1"
    output_schema_version: str = "dawki-assistant-response-v1"
    mode: Literal["disabled"] = "disabled"
    validated: bool = True


class AssistantResponse(BaseModel):
    correlation_id: UUID
    decision: AssistantDecision
    response: str
    citations: list[KnowledgeCitation]
    retrieval: RetrievalTrace
    model: ModelTrace
    safety_checks: list[str]
    disclaimer: str
    audit: AuditEnvelope
