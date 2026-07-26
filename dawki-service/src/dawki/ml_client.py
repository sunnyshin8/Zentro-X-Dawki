from __future__ import annotations

import json
import os
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from dawki.models import FeverIntake, MLSignal


ML_SERVICE_URL = os.getenv("DAWKI_ML_URL", "http://localhost:8083").rstrip("/")
ML_TIMEOUT_SECONDS = float(os.getenv("DAWKI_ML_TIMEOUT_SECONDS", "0.5"))


def predict_shadow_risk(
    intake: FeverIntake,
    *,
    correlation_id: str,
    traceparent: str | None = None,
) -> MLSignal | None:
    if intake.age_years is None or intake.temperature_f is None or not ML_SERVICE_URL:
        return None
    payload = {
        "age_years": intake.age_years,
        "temperature_f": intake.temperature_f,
        "pulse_bpm": intake.pulse_bpm,
        "respiratory_rate": intake.respiratory_rate,
        "systolic_bp": intake.systolic_bp,
        "diastolic_bp": intake.diastolic_bp,
        "oxygen_saturation": intake.oxygen_saturation,
        "pain_score": intake.pain_score,
    }
    headers = {"Content-Type": "application/json", "X-Correlation-ID": correlation_id}
    if traceparent:
        headers["traceparent"] = traceparent
    request = Request(
        f"{ML_SERVICE_URL}/v1/fever-risk/predict",
        data=json.dumps(payload).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urlopen(request, timeout=ML_TIMEOUT_SECONDS) as response:  # noqa: S310 - URL is operator configured.
            return MLSignal.model_validate_json(response.read())
    except (HTTPError, URLError, TimeoutError, ValueError, OSError):
        # Shadow inference must never delay or suppress the deterministic safety result.
        return None
