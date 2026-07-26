from __future__ import annotations

import json
import math
import os
from functools import lru_cache
from pathlib import Path
from typing import Any

from dawki_ml.models import FeverRiskFeatures, FeverRiskPrediction


MODEL_PATH = Path(
    os.getenv(
        "DAWKI_ML_MODEL_PATH",
        str(Path(__file__).resolve().parents[2] / "artifacts" / "fever_high_acuity_logistic_v2.json"),
    )
)
FEATURES = [
    "age_years",
    "temperature_f",
    "pulse_bpm",
    "respiratory_rate",
    "systolic_bp",
    "diastolic_bp",
    "oxygen_saturation",
    "pain_score",
]


@lru_cache(maxsize=1)
def load_artifact() -> dict[str, Any]:
    with MODEL_PATH.open(encoding="utf-8") as artifact_file:
        artifact = json.load(artifact_file)
    if artifact.get("raw_feature_order") != FEATURES:
        raise RuntimeError("Dawki ML artifact feature order is incompatible with the service")
    if artifact.get("approved_for_clinical_use") is not False:
        raise RuntimeError("Research artifact must explicitly remain unapproved")
    return artifact


def _engineer(values: dict[str, float | None], artifact: dict[str, Any]) -> tuple[list[float], list[str]]:
    missing = [name for name in FEATURES if values[name] is None]
    medians = artifact["imputation_medians"]
    completed = {
        name: float(values[name]) if values[name] is not None else float(medians[name])
        for name in FEATURES
    }
    transformed = [completed[name] for name in FEATURES]
    transformed.extend(float(name in missing) for name in FEATURES)
    for name, knots in artifact["feature_engineering"]["hinges"].items():
        transformed.extend(max(0.0, completed[name] - float(knot)) for knot in knots)
    transformed.extend(
        max(0.0, float(knot) - completed["oxygen_saturation"])
        for knot in artifact["feature_engineering"]["oxygen_deficit_knots"]
    )
    transformed.extend([
        completed["pulse_bpm"] / completed["systolic_bp"],
        completed["systolic_bp"] - completed["diastolic_bp"],
    ])
    if len(transformed) != len(artifact["feature_order"]):
        raise RuntimeError("Dawki ML engineered feature contract is incompatible with the artifact")
    return transformed, missing


def predict(features: FeverRiskFeatures) -> FeverRiskPrediction:
    artifact = load_artifact()
    values = features.model_dump()
    engineered, missing = _engineer(values, artifact)
    standardized = [
        (value - artifact["scaler_mean"][index]) / artifact["scaler_scale"][index]
        for index, value in enumerate(engineered)
    ]

    logit = artifact["intercept"] + sum(
        coefficient * value for coefficient, value in zip(artifact["coefficients"], standardized, strict=True)
    )
    raw_probability = 1 / (1 + math.exp(-max(min(logit, 40), -40)))
    raw_logit = math.log(max(min(raw_probability, 1 - 1e-6), 1e-6) / max(1 - raw_probability, 1e-6))
    calibration_logit = (
        artifact["calibration"]["intercept"] + artifact["calibration"]["coefficient"] * raw_logit
    )
    probability = 1 / (1 + math.exp(-max(min(calibration_logit, 40), -40)))
    threshold = float(artifact["operating_threshold"])
    if probability >= threshold:
        risk_band = "higher_model_signal"
    elif probability >= threshold * 0.5:
        risk_band = "intermediate_model_signal"
    else:
        risk_band = "lower_model_signal"

    return FeverRiskPrediction(
        model_version=artifact["model_version"],
        high_acuity_probability=round(probability, 4),
        risk_band=risk_band,
        threshold=threshold,
        missing_features=missing,
        warning=(
            "Research-only shadow signal trained on 2022 US emergency-department survey data. "
            "It must not diagnose, triage, delay emergency care, or replace clinician judgment."
        ),
    )
