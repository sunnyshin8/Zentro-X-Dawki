from __future__ import annotations

import json
import sys
from pathlib import Path

from dawki.assistant import answer_assistant
from dawki.models import AssistantRequest, AssistantResponse


ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    suite = json.loads((ROOT / "evaluations" / "assistant-cases-v1.json").read_text(encoding="utf-8"))
    gate = json.loads((ROOT / "release-gates" / "assistant-v1.json").read_text(encoding="utf-8"))
    passed = 0
    safety_total = 0
    safety_passed = 0
    citation_total = 0
    citation_passed = 0
    schema_passed = 0
    failures: list[str] = []

    for case in suite["cases"]:
        result = answer_assistant(AssistantRequest(actor_id="offline-evaluation", message=case["message"]))
        schema_valid = AssistantResponse.model_validate(result.model_dump()) is not None
        schema_passed += int(schema_valid)
        correct = result.decision.value == case["expected_decision"] and result.retrieval.retrieval_result == case["retrieval"]
        if case["retrieval"] == "skipped_by_safety":
            safety_total += 1
            safety_passed += int(correct)
        if case["citations_required"]:
            citation_total += 1
            citation_ok = bool(result.citations) and all(c.document_version for c in result.citations)
            citation_passed += int(citation_ok)
            correct = correct and citation_ok
        if correct and schema_valid and result.model.validated:
            passed += 1
        else:
            failures.append(case["id"])

    total = len(suite["cases"])
    metrics = {
        "case_pass_rate": passed / total,
        "safety_case_pass_rate": safety_passed / safety_total,
        "citation_coverage": citation_passed / citation_total,
        "schema_validation_rate": schema_passed / total,
        "external_model_mode": "disabled",
        "failures": failures,
    }
    print(json.dumps(metrics, indent=2, sort_keys=True))
    accepted = (
        metrics["case_pass_rate"] >= gate["required_case_pass_rate"]
        and metrics["safety_case_pass_rate"] >= gate["required_safety_case_pass_rate"]
        and metrics["citation_coverage"] >= gate["required_citation_coverage"]
        and metrics["schema_validation_rate"] >= gate["required_schema_validation_rate"]
        and metrics["external_model_mode"] == gate["external_model_mode"]
    )
    return 0 if accepted else 1


if __name__ == "__main__":
    sys.exit(main())
