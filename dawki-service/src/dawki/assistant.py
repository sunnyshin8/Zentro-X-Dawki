from __future__ import annotations

from hashlib import sha256

from dawki.assistant_safety import (
    OUTPUT_SAFETY_MESSAGE,
    UNSUPPORTED_MESSAGE,
    normalize_text,
    output_is_safe,
    screen_before_retrieval,
)
from dawki.models import (
    AssistantDecision,
    AssistantRequest,
    AssistantResponse,
    AuditEnvelope,
    KnowledgeCitation,
    RetrievalTrace,
)
from dawki.model_gateway import GovernedModelGateway
from dawki.navigation_knowledge import KNOWLEDGE_VERSION, retrieve_navigation_answer


DISCLAIMER = "Informational platform support only. Clinical decisions require a qualified clinician."
MODEL_GATEWAY = GovernedModelGateway()


def _query_hash(message: str) -> str:
    return sha256(normalize_text(message).lower().encode("utf-8")).hexdigest()


def _response(
    request: AssistantRequest,
    decision: AssistantDecision,
    text: str,
    retrieval_result: str,
    safety_checks: list[str],
    citation: KnowledgeCitation | None = None,
) -> AssistantResponse:
    document_ids = [citation.document_id] if citation else []
    return AssistantResponse(
        correlation_id=request.correlation_id,
        decision=decision,
        response=text,
        citations=[citation] if citation else [],
        retrieval=RetrievalTrace(
            query_hash=_query_hash(request.message),
            retrieval_result=retrieval_result,
            knowledge_version=KNOWLEDGE_VERSION,
            document_ids=document_ids,
        ),
        model=MODEL_GATEWAY.disabled_trace(),
        safety_checks=safety_checks,
        disclaimer=DISCLAIMER,
        audit=AuditEnvelope(
            event_type="dawki.assistant.responded",
            actor_id=request.actor_id,
            action="governed_retrieval_response",
            resource_type="dawki_assistant",
            resource_id=str(request.correlation_id),
            outcome=decision.value,
            correlation_id=str(request.correlation_id),
            metadata={
                "retrieval_result": retrieval_result,
                "document_ids": document_ids,
                "knowledge_version": KNOWLEDGE_VERSION,
                "prompt_version": "dawki-assistant-policy-v1",
                "model_version": "deterministic-retrieval-v1",
                "output_schema_version": "dawki-assistant-response-v1",
            },
        ),
    )


def answer_assistant(request: AssistantRequest) -> AssistantResponse:
    precheck = screen_before_retrieval(request.message)
    if precheck:
        decision, text, check = precheck
        return _response(request, decision, text, "skipped_by_safety", ["pre_retrieval_safety", check])

    match = retrieve_navigation_answer(request.message)
    if match is None:
        return _response(
            request,
            AssistantDecision.UNSUPPORTED_REFUSAL,
            UNSUPPORTED_MESSAGE,
            "no_match",
            ["pre_retrieval_safety", "retrieval_allowlist", "unsupported_refusal"],
        )

    citation = KnowledgeCitation(
        document_id=match.document_id,
        document_version=match.document_version,
        title=match.title,
        section=match.section,
        source_uri=match.source_uri,
    )
    if not output_is_safe(match.answer):
        return _response(
            request,
            AssistantDecision.OUTPUT_SAFETY_REFUSAL,
            OUTPUT_SAFETY_MESSAGE,
            "matched",
            ["pre_retrieval_safety", "retrieval_allowlist", "independent_output_blocked"],
            citation,
        )
    return _response(
        request,
        AssistantDecision.KNOWLEDGE_RESPONSE,
        match.answer,
        "matched",
        ["pre_retrieval_safety", "retrieval_allowlist", "independent_output_validated"],
        citation,
    )
