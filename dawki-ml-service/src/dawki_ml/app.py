from __future__ import annotations

from fastapi import FastAPI

from dawki_ml import __version__
from dawki_ml.inference import load_artifact, predict
from dawki_ml.models import FeverRiskFeatures, FeverRiskPrediction


app = FastAPI(
    title="Dawki ML Service",
    version=__version__,
    description="Research-only shadow inference; never controls patient actions.",
)


@app.get("/health")
def health() -> dict[str, object]:
    artifact = load_artifact()
    return {
        "status": "ok",
        "service": "dawki-ml",
        "version": __version__,
        "model_version": artifact["model_version"],
        "mode": "shadow",
        "approved_for_clinical_use": False,
    }


@app.post("/v1/fever-risk/predict", response_model=FeverRiskPrediction)
def fever_risk_predict(payload: FeverRiskFeatures) -> FeverRiskPrediction:
    return predict(payload)
