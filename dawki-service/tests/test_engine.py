from __future__ import annotations

import unittest

from dawki.engine import assert_transition, evaluate_fever
from dawki.models import Consent, FeverEvaluationRequest, FeverIntake, JourneyState, RiskLevel


def request_for(**intake_values: object) -> FeverEvaluationRequest:
    return FeverEvaluationRequest(
        actor_id="patient-test-1",
        consent=Consent(granted=True, policy_version="test-v1"),
        intake=FeverIntake(**intake_values),
    )


class FeverWorkflowTests(unittest.TestCase):
    def test_emergency_signal_escalates_and_never_offers_booking(self) -> None:
        result = evaluate_fever(
            request_for(
                age_years=30,
                temperature_c=38.5,
                duration_hours=12,
                breathing_difficulty=True,
            )
        )

        self.assertEqual(RiskLevel.EMERGENCY, result.risk)
        self.assertEqual(JourneyState.ESCALATED, result.state)
        self.assertEqual(
            ["show_emergency_instructions", "alert_clinical_team"],
            [action.action for action in result.actions],
        )
        self.assertIn("do not wait", result.immediate_action.title.lower())
        self.assertTrue(all("symptom" not in key for key in result.audit.metadata))

    def test_urgent_signal_requires_clinician_review(self) -> None:
        result = evaluate_fever(
            request_for(age_years=42, temperature_c=39, duration_hours=24, immunocompromised=True)
        )

        self.assertEqual(RiskLevel.URGENT, result.risk)
        self.assertEqual(JourneyState.CLINICIAN_REVIEW, result.state)
        self.assertTrue(result.actions[0].requires_human)
        self.assertTrue(result.immediate_action.clinician_review_required)

    def test_missing_core_fields_requests_information(self) -> None:
        result = evaluate_fever(request_for(symptoms=["feverish"]))

        self.assertEqual(RiskLevel.ELEVATED, result.risk)
        self.assertEqual(JourneyState.NEEDS_INFORMATION, result.state)
        self.assertIn("age_years", result.actions[0].message)

    def test_routine_intake_only_offers_appointment(self) -> None:
        result = evaluate_fever(request_for(age_years=25, temperature_c=38, duration_hours=8))

        self.assertEqual(RiskLevel.ROUTINE, result.risk)
        self.assertEqual(JourneyState.ACTION_READY, result.state)
        self.assertEqual("offer_appointment", result.actions[0].action)
        self.assertEqual("deterministic_safety_rules", result.immediate_action.basis)

    def test_denied_consent_closes_without_processing(self) -> None:
        request = FeverEvaluationRequest(
            actor_id="patient-test-1",
            consent=Consent(granted=False, policy_version="test-v1"),
            intake=FeverIntake(breathing_difficulty=True),
        )

        result = evaluate_fever(request)

        self.assertEqual(JourneyState.CLOSED, result.state)
        self.assertEqual("consent_denied", result.audit.outcome)

    def test_illegal_transition_is_refused(self) -> None:
        with self.assertRaisesRegex(ValueError, "illegal Dawki transition"):
            assert_transition(JourneyState.CREATED, JourneyState.ACTION_READY)


if __name__ == "__main__":
    unittest.main()
