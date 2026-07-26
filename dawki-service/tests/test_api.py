from __future__ import annotations

import unittest

from fastapi import Response
from pydantic import ValidationError
from starlette.requests import Request

from dawki.app import app, assistant_respond, fever_evaluate, health
from dawki.models import AssistantRequest, Consent, FeverEvaluationRequest, FeverIntake


def emergency_request() -> FeverEvaluationRequest:
    return FeverEvaluationRequest(
        actor_id="patient-api-test",
        consent=Consent(granted=True, policy_version="test-v1", purposes=["care_navigation"]),
        intake=FeverIntake(
            age_years=30,
            temperature_c=38.5,
            duration_hours=6,
            breathing_difficulty=True,
        ),
    )


class DawkiApiTests(unittest.TestCase):
    def test_health_endpoint(self) -> None:
        self.assertEqual("dawki-workflow", health()["service"])

    def test_openapi_exposes_fever_endpoint(self) -> None:
        self.assertIn("/v1/fever/evaluate", app.openapi()["paths"])

    def test_openapi_exposes_governed_assistant_endpoint(self) -> None:
        self.assertIn("/v1/assistant/respond", app.openapi()["paths"])

    def test_assistant_response_has_governance_headers(self) -> None:
        response = Response()
        result = assistant_respond(
            AssistantRequest(actor_id="patient-api-test", message="How do I use telehealth?"), response
        )
        self.assertEqual("knowledge_response", result.decision)
        self.assertEqual(str(result.correlation_id), response.headers["x-correlation-id"])
        self.assertEqual(result.retrieval.knowledge_version, response.headers["x-dawki-knowledge-version"])

    def test_emergency_response_has_correlation_headers(self) -> None:
        response = Response()
        request = Request({"type": "http", "headers": []})
        result = fever_evaluate(emergency_request(), response, request)

        self.assertEqual("emergency", result.risk)
        self.assertEqual(str(result.correlation_id), response.headers["x-correlation-id"])
        self.assertIn("not-clinically-approved", response.headers["x-dawki-ruleset"])

    def test_invalid_temperature_is_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            FeverIntake(temperature_c=99)

    def test_fahrenheit_is_normalized_for_safety_rules(self) -> None:
        intake = FeverIntake(temperature_f=104)
        self.assertAlmostEqual(40, intake.temperature_c or 0, places=1)


if __name__ == "__main__":
    unittest.main()
