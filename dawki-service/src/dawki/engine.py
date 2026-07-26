from __future__ import annotations

from dawki.models import (
    ActionType,
    AuditEnvelope,
    FeverEvaluationRequest,
    FeverEvaluationResponse,
    ImmediateActionPlan,
    JourneyState,
    MLSignal,
    RecommendedAction,
    RiskLevel,
)
from dawki.safety import RULESET_VERSION, assess_fever


DISCLAIMER = (
    "Dawki provides care-navigation information only. It does not diagnose conditions or recommend "
    "treatment. A clinician must review clinical decisions."
)
ACTION_MODEL_VERSION = "dawki-immediate-action-0.2-not-clinically-approved"

ALLOWED_TRANSITIONS: dict[JourneyState, set[JourneyState]] = {
    JourneyState.CREATED: {JourneyState.CONSENTED, JourneyState.CLOSED},
    JourneyState.CONSENTED: {JourneyState.SCREENED},
    JourneyState.SCREENED: {
        JourneyState.NEEDS_INFORMATION,
        JourneyState.CLINICIAN_REVIEW,
        JourneyState.ACTION_READY,
        JourneyState.ESCALATED,
    },
    JourneyState.NEEDS_INFORMATION: {JourneyState.CONSENTED, JourneyState.CLOSED},
    JourneyState.CLINICIAN_REVIEW: {JourneyState.ACTION_READY, JourneyState.ESCALATED, JourneyState.CLOSED},
    JourneyState.ACTION_READY: {JourneyState.CLOSED},
    JourneyState.ESCALATED: {JourneyState.CLOSED},
    JourneyState.CLOSED: set(),
}


def assert_transition(previous: JourneyState, next_state: JourneyState) -> None:
    if next_state not in ALLOWED_TRANSITIONS[previous]:
        raise ValueError(f"illegal Dawki transition: {previous} -> {next_state}")


def evaluate_fever(
    request: FeverEvaluationRequest,
    *,
    ml_signal: MLSignal | None = None,
) -> FeverEvaluationResponse:
    if not request.consent.granted:
        return _consent_denied(request)

    assert_transition(JourneyState.CREATED, JourneyState.CONSENTED)
    assert_transition(JourneyState.CONSENTED, JourneyState.SCREENED)
    assessment = assess_fever(request.intake)

    if assessment.risk == RiskLevel.EMERGENCY:
        state = JourneyState.ESCALATED
        actions = [
            RecommendedAction(
                action=ActionType.SHOW_EMERGENCY_INSTRUCTIONS,
                requires_human=False,
                message="Show the clinic-approved emergency instructions immediately.",
            ),
            RecommendedAction(
                action=ActionType.ALERT_CLINICAL_TEAM,
                requires_human=True,
                message="Create a highest-priority clinical escalation; do not wait for an AI response.",
            ),
        ]
    elif assessment.risk == RiskLevel.URGENT:
        state = JourneyState.CLINICIAN_REVIEW
        actions = [
            RecommendedAction(
                action=ActionType.QUEUE_CLINICIAN_REVIEW,
                requires_human=True,
                message="Place the intake in the urgent clinician review queue.",
            )
        ]
    elif assessment.missing_fields:
        state = JourneyState.NEEDS_INFORMATION
        actions = [
            RecommendedAction(
                action=ActionType.REQUEST_INFORMATION,
                requires_human=False,
                message=f"Request the missing intake fields: {', '.join(assessment.missing_fields)}.",
            )
        ]
    else:
        state = JourneyState.ACTION_READY
        actions = [
            RecommendedAction(
                action=ActionType.OFFER_APPOINTMENT,
                requires_human=False,
                message="Offer available appointment options without making a diagnosis.",
            )
        ]

    assert_transition(JourneyState.SCREENED, state)
    audit = _audit(request, state, assessment.risk, len(assessment.matches))
    return FeverEvaluationResponse(
        journey_id=request.journey_id,
        correlation_id=request.correlation_id,
        previous_state=JourneyState.SCREENED,
        state=state,
        risk=assessment.risk,
        ruleset_version=RULESET_VERSION,
        matched_rules=assessment.matches,
        actions=actions,
        immediate_action=_immediate_action(assessment.risk, assessment.missing_fields),
        ml_signal=ml_signal,
        disclaimer=DISCLAIMER,
        audit=audit,
    )


def _consent_denied(request: FeverEvaluationRequest) -> FeverEvaluationResponse:
    assert_transition(JourneyState.CREATED, JourneyState.CLOSED)
    action = RecommendedAction(
        action=ActionType.ROUTE_SUPPORT,
        requires_human=True,
        message="Do not process health information; offer privacy-preserving support options.",
    )
    audit = _audit(request, JourneyState.CLOSED, RiskLevel.ROUTINE, 0, outcome="consent_denied")
    return FeverEvaluationResponse(
        journey_id=request.journey_id,
        correlation_id=request.correlation_id,
        previous_state=JourneyState.CREATED,
        state=JourneyState.CLOSED,
        risk=RiskLevel.ROUTINE,
        ruleset_version=RULESET_VERSION,
        matched_rules=[],
        actions=[action],
        immediate_action=ImmediateActionPlan(
            model_version=ACTION_MODEL_VERSION,
            title="Consent is needed before Dawki can process this intake",
            steps=["Contact the clinic directly for privacy-preserving support."],
            clinician_review_required=True,
            warning="For emergency symptoms, contact local emergency services immediately.",
        ),
        disclaimer=DISCLAIMER,
        audit=audit,
    )


def _immediate_action(risk: RiskLevel, missing_fields: list[str]) -> ImmediateActionPlan:
    if risk == RiskLevel.EMERGENCY:
        return ImmediateActionPlan(
            model_version=ACTION_MODEL_VERSION,
            title="Act now    do not wait for a doctor to become available",
            steps=[
                "Contact local emergency services or go to the nearest emergency department now.",
                "Do not wait for a website response, appointment slot, or clinician callback.",
                "Follow the emergency dispatcher's instructions and keep this intake reference available.",
            ],
            clinician_review_required=True,
            warning="Dawki does not provide diagnosis or treatment instructions.",
        )
    if risk == RiskLevel.URGENT:
        return ImmediateActionPlan(
            model_version=ACTION_MODEL_VERSION,
            title="Seek urgent clinical review while Dawki alerts the care team",
            steps=[
                "Contact the clinic or its on-call service now and state that an urgent review was requested.",
                "Keep your phone available for the clinical team and do not rely only on the online queue.",
                "If breathing difficulty, confusion, inability to wake, seizure, or another emergency sign begins, contact emergency services immediately.",
            ],
            clinician_review_required=True,
            warning="These are routing instructions, not treatment advice.",
        )
    if missing_fields:
        return ImmediateActionPlan(
            model_version=ACTION_MODEL_VERSION,
            title="Complete the missing safety information",
            steps=[
                f"Provide: {', '.join(missing_fields)}.",
                "Contact the clinic directly if you cannot obtain the information or remain concerned.",
                "For emergency symptoms, contact local emergency services immediately.",
            ],
            clinician_review_required=False,
            warning="No clinical conclusion was produced from incomplete information.",
        )
    return ImmediateActionPlan(
        model_version=ACTION_MODEL_VERSION,
        title="Arrange clinician follow-up",
        steps=[
            "Choose an available appointment or contact the clinic if no suitable slot is shown.",
            "Return to the safety intake if the condition changes or new warning signs appear.",
            "For emergency symptoms, contact local emergency services immediately.",
        ],
        clinician_review_required=False,
        warning="Dawki has not diagnosed a condition or recommended treatment.",
    )


def _audit(
    request: FeverEvaluationRequest,
    state: JourneyState,
    risk: RiskLevel,
    matched_rule_count: int,
    *,
    outcome: str = "evaluated",
) -> AuditEnvelope:
    # Deliberately exclude symptoms and free text. The system of record can link
    # to separately protected clinical data using journey_id.
    return AuditEnvelope(
        event_type="dawki.fever.evaluated",
        actor_id=request.actor_id,
        action="evaluate_fever_intake",
        resource_id=str(request.journey_id),
        outcome=outcome,
        correlation_id=str(request.correlation_id),
        metadata={
            "state": state,
            "risk": risk,
            "ruleset_version": RULESET_VERSION,
            "matched_rule_count": matched_rule_count,
            "consent_policy_version": request.consent.policy_version,
        },
    )
