from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
PROTOCOL = ROOT / "clinical-governance" / "protocols" / "fever-prototype-0.1-not-clinically-approved.json"
APPROVAL = ROOT / "clinical-governance" / "approvals" / "fever-prototype-0.1.json"
DATASET = ROOT / "dawki-service" / "evaluations" / "fever-red-flags-v1.json"
SAFETY_SOURCE = ROOT / "dawki-service" / "src" / "dawki" / "safety.py"


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate immutable Dawki clinical-governance records")
    parser.add_argument("--require-approved", action="store_true")
    args = parser.parse_args()

    protocol = json.loads(PROTOCOL.read_text(encoding="utf-8"))
    approval = json.loads(APPROVAL.read_text(encoding="utf-8"))
    dataset = json.loads(DATASET.read_text(encoding="utf-8"))
    digest = hashlib.sha256(PROTOCOL.read_bytes()).hexdigest()
    errors: list[str] = []

    if approval["protocol_sha256"] != digest:
        errors.append("approval record does not match the protocol SHA-256")
    if approval["protocol_version"] != protocol["protocol_version"]:
        errors.append("approval and protocol versions differ")
    if dataset["protocol_version"] != protocol["protocol_version"]:
        errors.append("evaluation dataset and protocol versions differ")
    if f'RULESET_VERSION = "{protocol["protocol_version"]}"' not in SAFETY_SOURCE.read_text(encoding="utf-8"):
        errors.append("implemented RULESET_VERSION differs from the reviewed protocol")
    if protocol["approved_for_clinical_use"] is not False:
        errors.append("prototype protocol must remain explicitly unapproved")

    approved = approval["status"] == "approved"
    if approved and (
        not approval["clinical_safety_owner"] or not approval["reviewers"]
        or not approval["effective_at"] or not approval["approved_for_clinical_use"]
    ):
        errors.append("approved record is missing accountable owner, reviewers, date, or approval flag")
    if args.require_approved and not approved:
        errors.append("clinical approval is required but the record remains pending")

    result = {
        "protocol_version": protocol["protocol_version"],
        "protocol_sha256": digest,
        "approval_status": approval["status"],
        "approved_for_clinical_use": approved and approval["approved_for_clinical_use"],
        "evaluation_cases": len(dataset["cases"]),
        "valid": not errors,
        "errors": errors,
    }
    print(json.dumps(result, indent=2))
    raise SystemExit(1 if errors else 0)


if __name__ == "__main__":
    main()
