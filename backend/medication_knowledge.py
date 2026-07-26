"""Approval-gated access to Dawki medication information records."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import date
from pathlib import Path

DEFAULT_RECORDS_DIR = Path(__file__).resolve().parents[1] / "knowledge-base" / "medications"


@dataclass(frozen=True)
class MedicationSearchResult:
    record_id: str
    generic_name: str
    summary: str
    labelled_uses: tuple[str, ...]
    warnings: tuple[str, ...]
    protocol_version: str
    sources: tuple[dict, ...]


class MedicationKnowledgeRepository:
    def __init__(self, records_dir: Path = DEFAULT_RECORDS_DIR, today: date | None = None):
        self.records_dir = records_dir
        self.today = today or date.today()

    def _approved_records(self) -> list[dict]:
        approved: list[dict] = []
        for path in sorted(self.records_dir.glob("*.json")):
            try:
                record = json.loads(path.read_text(encoding="utf-8"))
                review = record.get("review") or {}
                expires_at = review.get("expires_at")
                if record.get("approval_status") != "approved" or not expires_at:
                    continue
                if date.fromisoformat(expires_at) < self.today:
                    continue
                approved.append(record)
            except (OSError, json.JSONDecodeError, TypeError, ValueError):
                # A malformed record is unavailable; publishing validation reports the detail.
                continue
        return approved

    def search(self, query: str, limit: int = 5) -> list[MedicationSearchResult]:
        terms = {term for term in query.casefold().split() if len(term) > 2}
        if not terms or limit < 1:
            return []

        matches: list[MedicationSearchResult] = []
        for record in self._approved_records():
            searchable = " ".join([
                record.get("generic_name", ""),
                *record.get("aliases", []),
                record.get("summary", ""),
                *record.get("labelled_uses", []),
            ]).casefold()
            if not any(term in searchable for term in terms):
                continue
            matches.append(MedicationSearchResult(
                record_id=record["record_id"],
                generic_name=record["generic_name"],
                summary=record["summary"],
                labelled_uses=tuple(record.get("labelled_uses", [])),
                warnings=tuple(record.get("warnings", [])),
                protocol_version=record["protocol_version"],
                sources=tuple(record["sources"]),
            ))
            if len(matches) >= limit:
                break
        return matches

