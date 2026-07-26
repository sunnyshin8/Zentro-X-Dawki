#!/usr/bin/env python3
"""Validate Dawki medication records without third-party dependencies."""

from __future__ import annotations

import json
import sys
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
RECORDS_DIR = ROOT / "medications"
ALLOWED_STATUSES = {"draft", "in_review", "approved", "retired"}
ALLOWED_AUDIENCES = {"clinician_review_only", "patient_information"}
REQUIRED_FIELDS = {
    "record_id", "schema_version", "generic_name", "aliases", "jurisdiction", "audience",
    "approval_status", "protocol_version", "summary", "labelled_uses", "warnings", "sources",
    "review",
}
PROHIBITED_KEYS = {
    "dose", "dosage", "frequency", "duration", "max_dose", "pediatric_dose",
    "recommendation_rules", "symptom_matches",
}
AUTHORITATIVE_HOST_SUFFIXES = (
    "dailymed.nlm.nih.gov",
    "mohfw.gov.in",
    "cdsco.gov.in",
    "who.int",
)


def _walk_keys(value: object) -> set[str]:
    if isinstance(value, dict):
        keys = set(value)
        for child in value.values():
            keys.update(_walk_keys(child))
        return keys
    if isinstance(value, list):
        keys: set[str] = set()
        for child in value:
            keys.update(_walk_keys(child))
        return keys
    return set()


def validate_record(record: object, today: date | None = None) -> list[str]:
    errors: list[str] = []
    today = today or date.today()
    if not isinstance(record, dict):
        return ["record must be a JSON object"]

    missing = REQUIRED_FIELDS - set(record)
    if missing:
        errors.append(f"missing required fields: {', '.join(sorted(missing))}")

    if record.get("schema_version") != "1.0":
        errors.append("schema_version must be 1.0")
    if record.get("approval_status") not in ALLOWED_STATUSES:
        errors.append("approval_status is invalid")
    if record.get("audience") not in ALLOWED_AUDIENCES:
        errors.append("audience is invalid")

    prohibited = _walk_keys(record) & PROHIBITED_KEYS
    if prohibited:
        errors.append(f"patient-specific treatment fields are prohibited: {', '.join(sorted(prohibited))}")

    sources = record.get("sources")
    if not isinstance(sources, list) or not sources:
        errors.append("at least one authoritative source is required")
    else:
        for index, source in enumerate(sources):
            if not isinstance(source, dict):
                errors.append(f"source {index} must be an object")
                continue
            url = source.get("url", "")
            parsed = urlparse(url) if isinstance(url, str) else None
            host = (parsed.hostname or "").lower() if parsed else ""
            if not parsed or parsed.scheme != "https" or not any(
                host == suffix or host.endswith(f".{suffix}") for suffix in AUTHORITATIVE_HOST_SUFFIXES
            ):
                errors.append(f"source {index} is not on the authoritative-domain allowlist")
            for field in ("title", "publisher", "source_updated_at", "retrieved_at"):
                if not source.get(field):
                    errors.append(f"source {index} is missing {field}")

    if record.get("approval_status") == "approved":
        review = record.get("review")
        if not isinstance(review, dict):
            errors.append("approved records require review metadata")
        else:
            for field in ("reviewer_id", "reviewed_at", "expires_at", "approval_note"):
                if not review.get(field):
                    errors.append(f"approved record is missing review.{field}")
            try:
                if review.get("expires_at") and date.fromisoformat(review["expires_at"]) < today:
                    errors.append("approved record review has expired")
            except (TypeError, ValueError):
                errors.append("review.expires_at must be an ISO date")

    return errors


def validate_directory(directory: Path = RECORDS_DIR) -> list[str]:
    errors: list[str] = []
    paths = sorted(directory.glob("*.json"))
    if not paths:
        return [f"no medication records found in {directory}"]
    seen_ids: set[str] = set()
    for path in paths:
        try:
            record = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            errors.append(f"{path.name}: invalid JSON: {exc}")
            continue
        record_id = record.get("record_id") if isinstance(record, dict) else None
        if record_id in seen_ids:
            errors.append(f"{path.name}: duplicate record_id {record_id}")
        if isinstance(record_id, str):
            seen_ids.add(record_id)
        errors.extend(f"{path.name}: {error}" for error in validate_record(record))
    return errors


if __name__ == "__main__":
    validation_errors = validate_directory()
    if validation_errors:
        print("\n".join(validation_errors), file=sys.stderr)
        raise SystemExit(1)
    print(f"Validated medication records in {RECORDS_DIR}")

