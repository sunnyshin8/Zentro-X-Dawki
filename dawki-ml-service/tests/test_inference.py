from __future__ import annotations

import unittest

from dawki_ml.inference import load_artifact, predict
from dawki_ml.models import FeverRiskFeatures


class InferenceTests(unittest.TestCase):
    def test_artifact_is_explicitly_shadow_only(self) -> None:
        artifact = load_artifact()
        self.assertFalse(artifact["approved_for_clinical_use"])
        self.assertEqual("shadow", artifact["mode"])
        self.assertEqual(2, artifact["schema_version"])
        self.assertIn("calibration", artifact)
        self.assertIn("subgroup_metrics", artifact)

    def test_prediction_is_bounded_and_never_controls_action(self) -> None:
        result = predict(FeverRiskFeatures(age_years=35, temperature_f=102.4))
        self.assertGreaterEqual(result.high_acuity_probability, 0)
        self.assertLessEqual(result.high_acuity_probability, 1)
        self.assertFalse(result.approved_for_clinical_use)
        self.assertFalse(result.affects_patient_action)
        self.assertIn("pulse_bpm", result.missing_features)


if __name__ == "__main__":
    unittest.main()
