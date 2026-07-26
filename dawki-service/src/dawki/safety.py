from __future__ import annotations

from dataclasses import dataclass

from dawki.models import FeverIntake, RiskLevel, RuleMatch


# This prototype ruleset establishes the enforcement mechanism. A designated
# clinical owner must approve its medical content before patient use.
RULESET_VERSION = "fever-prototype-0.1-not-clinically-approved"


@dataclass(frozen=True)
class SafetyAssessment:
    risk: RiskLevel
    matches: list[RuleMatch]
    missing_fields: list[str]


def assess_fever(intake: FeverIntake) -> SafetyAssessment:
    matches: list[RuleMatch] = []

    emergency_flags = (
        ("FEVER-EM-001", intake.breathing_difficulty, "Breathing difficulty was reported."),
        ("FEVER-EM-002", intake.confusion_or_unresponsive, "Confusion or unresponsiveness was reported."),
        ("FEVER-EM-003", intake.seizure, "A seizure was reported."),
    )
    for rule_id, triggered, reason in emergency_flags:
        if triggered:
            matches.append(RuleMatch(rule_id=rule_id, reason=reason, risk=RiskLevel.EMERGENCY))

    urgent_flags = (
        ("FEVER-URG-001", intake.unable_to_keep_fluids, "The patient cannot keep fluids down."),
        ("FEVER-URG-002", intake.stiff_neck, "Fever with a stiff neck was reported."),
        ("FEVER-URG-003", intake.non_blanching_rash, "A non-blanching rash was reported."),
        ("FEVER-URG-004", intake.immunocompromised, "The patient reports being immunocompromised."),
        ("FEVER-URG-005", intake.pregnant, "Pregnancy requires clinician review of fever symptoms."),
        (
            "FEVER-URG-006",
            intake.temperature_c is not None and intake.temperature_c >= 40,
            "A temperature at or above the prototype high-fever threshold was reported.",
        ),
        (
            "FEVER-URG-007",
            intake.age_years is not None
            and intake.age_years < 0.25
            and intake.temperature_c is not None
            and intake.temperature_c >= 38,
            "Fever was reported for an infant under three months.",
        ),
    )
    for rule_id, triggered, reason in urgent_flags:
        if triggered:
            matches.append(RuleMatch(rule_id=rule_id, reason=reason, risk=RiskLevel.URGENT))

    missing_fields = [
        field
        for field, value in (
            ("age_years", intake.age_years),
            ("temperature_c", intake.temperature_c),
            ("duration_hours", intake.duration_hours),
        )
        if value is None
    ]

    if any(match.risk == RiskLevel.EMERGENCY for match in matches):
        risk = RiskLevel.EMERGENCY
    elif matches:
        risk = RiskLevel.URGENT
    elif missing_fields:
        risk = RiskLevel.ELEVATED
    else:
        risk = RiskLevel.ROUTINE

    return SafetyAssessment(risk=risk, matches=matches, missing_fields=missing_fields)

