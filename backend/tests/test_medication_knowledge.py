import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

from backend.medication_knowledge import MedicationKnowledgeRepository


class MedicationKnowledgeRepositoryTests(unittest.TestCase):
    def _write(self, directory: Path, status: str, expires_at: str | None) -> None:
        record = {
            "record_id": "med-test",
            "generic_name": "Test medicine",
            "aliases": ["Test alias"],
            "summary": "Information for fever",
            "labelled_uses": ["A labelled use"],
            "warnings": ["A warning"],
            "protocol_version": "test-1",
            "approval_status": status,
            "sources": [{"title": "Source", "url": "https://example.test"}],
            "review": {"expires_at": expires_at},
        }
        (directory / "test.json").write_text(json.dumps(record), encoding="utf-8")

    def test_draft_records_are_never_retrieved(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            self._write(directory, "draft", None)
            repository = MedicationKnowledgeRepository(directory, date(2026, 7, 18))
            self.assertEqual([], repository.search("fever"))

    def test_current_approved_record_is_retrieved_with_sources(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            self._write(directory, "approved", "2027-07-18")
            repository = MedicationKnowledgeRepository(directory, date(2026, 7, 18))
            results = repository.search("fever")
            self.assertEqual(1, len(results))
            self.assertEqual("med-test", results[0].record_id)
            self.assertEqual("Source", results[0].sources[0]["title"])

    def test_expired_approved_record_is_not_retrieved(self):
        with tempfile.TemporaryDirectory() as temp:
            directory = Path(temp)
            self._write(directory, "approved", "2026-07-17")
            repository = MedicationKnowledgeRepository(directory, date(2026, 7, 18))
            self.assertEqual([], repository.search("fever"))


if __name__ == "__main__":
    unittest.main()
