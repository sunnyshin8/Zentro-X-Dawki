from __future__ import annotations

from pydantic import BaseModel, Field


class FeverRiskFeatures(BaseModel):
    age_years: float = Field(ge=0, le=130)
    temperature_f: float = Field(ge=86, le=113)
    pulse_bpm: float | None = Field(default=None, ge=20, le=250)
    respiratory_rate: float | None = Field(default=None, ge=5, le=80)
    systolic_bp: float | None = Field(default=None, ge=50, le=260)
    diastolic_bp: float | None = Field(default=None, ge=20, le=180)
    oxygen_saturation: float | None = Field(default=None, ge=50, le=100)
    pain_score: float | None = Field(default=None, ge=0, le=10)


class FeverRiskPrediction(BaseModel):
    model_version: str
    mode: str = "shadow"
    target: str = "recorded_ed_triage_level_1_or_2"
    high_acuity_probability: float
    risk_band: str
    threshold: float
    missing_features: list[str]
    approved_for_clinical_use: bool = False
    affects_patient_action: bool = False
    warning: str
