import importlib.util
import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "validate.py"
SPEC = importlib.util.spec_from_file_location("knowledge_validator", SCRIPT)
validator = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(validator)


class MedicationValidationTests(unittest.TestCase):
    def setUp(self):
        record_path = Path(__file__).resolve().parents[1] / "medications" / "paracetamol.json"
        self.record = json.loads(record_path.read_text(encoding="utf-8"))

    def test_starter_draft_is_valid(self):
        self.assertEqual([], validator.validate_record(self.record))

    def test_dosage_fields_are_rejected(self):
        self.record["dosage"] = "unsafe example"
        errors = validator.validate_record(self.record)
        self.assertTrue(any("treatment fields are prohibited" in error for error in errors))

    def test_unreviewed_record_cannot_be_approved(self):
        self.record["approval_status"] = "approved"
        errors = validator.validate_record(self.record)
        self.assertTrue(any("review.reviewer_id" in error for error in errors))

    def test_untrusted_source_is_rejected(self):
        self.record["sources"][0]["url"] = "https://example.com/medicine"
        errors = validator.validate_record(self.record)
        self.assertTrue(any("authoritative-domain allowlist" in error for error in errors))


if __name__ == "__main__":
    unittest.main()

