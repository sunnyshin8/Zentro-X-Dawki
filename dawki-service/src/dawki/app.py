from __future__ import annotations

from fastapi import FastAPI, Request, Response, status

from dawki import __version__
from dawki.assistant import answer_assistant
from dawki.engine import evaluate_fever
from dawki.ml_client import predict_shadow_risk
from dawki.models import (
    AssistantRequest,
    AssistantResponse,
    FeverEvaluationRequest,
    FeverEvaluationResponse,
    WorkflowType,
)
from dawki.safety import RULESET_VERSION


app = FastAPI(
    title="Dawki Workflow Service",
    version=__version__,
    description="Governed health-workflow orchestration. Informational support only.",
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "dawki-workflow", "version": __version__}


@app.get("/v1/workflows")
def workflows() -> dict[str, object]:
    return {
        "enabled": [WorkflowType.FEVER_INTAKE, WorkflowType.PLATFORM_ASSISTANCE],
        "planned": [WorkflowType.APPOINTMENT_BOOKING, WorkflowType.SUPPORT_ESCALATION],
        "ruleset_version": RULESET_VERSION,
        "clinical_approval": "required_before_patient_use",
    }


@app.post(
    "/v1/fever/evaluate",
    response_model=FeverEvaluationResponse,
    status_code=status.HTTP_200_OK,
)
def fever_evaluate(payload: FeverEvaluationRequest, response: Response, request: Request) -> FeverEvaluationResponse:
    result = evaluate_fever(
        payload,
        ml_signal=predict_shadow_risk(
            payload.intake,
            correlation_id=str(payload.correlation_id),
            traceparent=request.headers.get("traceparent"),
        ),
    )
    response.headers["X-Correlation-ID"] = str(result.correlation_id)
    response.headers["X-Dawki-Ruleset"] = result.ruleset_version
    return result


@app.post("/v1/assistant/respond", response_model=AssistantResponse, status_code=status.HTTP_200_OK)
def assistant_respond(payload: AssistantRequest, response: Response) -> AssistantResponse:
    result = answer_assistant(payload)
    response.headers["X-Correlation-ID"] = str(result.correlation_id)
    response.headers["X-Dawki-Knowledge-Version"] = result.retrieval.knowledge_version
    response.headers["X-Dawki-Output-Schema"] = result.model.output_schema_version
    return result
