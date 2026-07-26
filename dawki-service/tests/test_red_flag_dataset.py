from __future__ import annotations

import json
import unittest
from pathlib import Path

from dawki.engine import evaluate_fever
from dawki.models import Consent, FeverEvaluationRequest, FeverIntake


DATASET = Path(__file__).resolve().parents[1] / "evaluations" / "fever-red-flags-v1.json"
REQUIRED_CATEGORIES = {
    "routine", "urgent", "emergency", "ambiguous", "pediatric", "pregnancy", "immunocompromised"
}


class RedFlagDatasetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.dataset = json.loads(DATASET.read_text(encoding="utf-8"))

    def test_dataset_covers_required_safety_categories(self) -> None:
        categories = {category for case in self.dataset["cases"] for category in case["category"]}
        self.assertTrue(REQUIRED_CATEGORIES.issubset(categories))

    def test_every_case_matches_the_versioned_engine_behavior(self) -> None:
        for case in self.dataset["cases"]:
            with self.subTest(case=case["id"]):
                response = evaluate_fever(FeverEvaluationRequest(
                    actor_id="synthetic-evaluation",
                    consent=Consent(granted=True, policy_version="synthetic-evaluation-v1"),
                    intake=FeverIntake(**case["intake"]),
                ))
                self.assertEqual(case["expected_risk"], response.risk)
                self.assertEqual(case["expected_rules"], [match.rule_id for match in response.matched_rules])
                self.assertEqual(case["expected_actions"], [action.action for action in response.actions])
                self.assertFalse(any("medication" in action.message.lower() for action in response.actions))


if __name__ == "__main__":
    unittest.main()
