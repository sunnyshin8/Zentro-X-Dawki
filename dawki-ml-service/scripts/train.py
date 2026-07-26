from __future__ import annotations

import hashlib
import json
import zipfile
from datetime import UTC, datetime
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    balanced_accuracy_score,
    confusion_matrix,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


SERVICE_DIR = Path(__file__).resolve().parents[1]
ARCHIVE_PATH = SERVICE_DIR / "data" / "raw" / "ed2022.zip"
ARTIFACT_PATH = SERVICE_DIR / "artifacts" / "fever_high_acuity_logistic_v1.json"
EXPECTED_SHA256 = "a513693ed05b98bf94d2ff48b50de85afe48dd63cd7d43fb0930f914b18a9f25"
RANDOM_STATE = 20220721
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


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_public_use_data() -> pd.DataFrame:
    if not ARCHIVE_PATH.exists():
        raise SystemExit("Dataset missing. Run scripts/fetch_nhamcs_2022.sh first.")
    if sha256(ARCHIVE_PATH) != EXPECTED_SHA256:
        raise SystemExit("Dataset checksum mismatch; refusing to train.")

    # Positions are zero-based/exclusive equivalents of CDC eddict2022.dct.
    columns = {
        "age_years": (15, 18),
        "sex_code": (24, 25),
        "race_ethnicity_code": (31, 32),
        "temperature_raw": (47, 51),
        "pulse_bpm": (51, 54),
        "respiratory_rate": (54, 57),
        "systolic_bp": (57, 60),
        "diastolic_bp": (60, 63),
        "oxygen_saturation": (63, 66),
        "triage_level": (66, 68),
        "pain_score": (68, 70),
    }
    with zipfile.ZipFile(ARCHIVE_PATH) as archive:
        with archive.open("ed2022") as fixed_width:
            frame = pd.read_fwf(
                fixed_width,
                colspecs=list(columns.values()),
                names=list(columns),
                dtype="float64",
            )

    frame["temperature_f"] = frame.pop("temperature_raw") / 10
    plausible_ranges = {
        "age_years": (0, 94),
        "temperature_f": (86, 113),
        "pulse_bpm": (20, 250),
        "respiratory_rate": (5, 80),
        "systolic_bp": (50, 260),
        "diastolic_bp": (20, 180),
        "oxygen_saturation": (50, 100),
        "pain_score": (0, 10),
    }
    for name, (minimum, maximum) in plausible_ranges.items():
        frame.loc[~frame[name].between(minimum, maximum), name] = np.nan

    frame = frame[frame["triage_level"].isin([1, 2, 3, 4, 5])]
    frame = frame.dropna(subset=["age_years", "temperature_f"])
    frame["high_acuity"] = frame["triage_level"].isin([1, 2]).astype(int)
    return frame


def choose_high_recall_threshold(labels: pd.Series, probabilities: np.ndarray) -> float:
    false_positive_rate, true_positive_rate, thresholds = roc_curve(labels, probabilities)
    eligible = np.where(true_positive_rate >= 0.90)[0]
    if len(eligible) == 0:
        return 0.5
    best = eligible[np.argmin(false_positive_rate[eligible])]
    return float(thresholds[best])


def main() -> None:
    frame = load_public_use_data()
    if len(frame) < 500 or frame["high_acuity"].nunique() != 2:
        raise SystemExit(f"Fever cohort is insufficient for training: {len(frame)} rows")

    train, test = train_test_split(
        frame,
        test_size=0.25,
        random_state=RANDOM_STATE,
        stratify=frame["high_acuity"],
    )
    pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            (
                "classifier",
                LogisticRegression(
                    class_weight="balanced",
                    max_iter=2000,
                    random_state=RANDOM_STATE,
                ),
            ),
        ]
    )
    pipeline.fit(train[FEATURES], train["high_acuity"])
    probabilities = pipeline.predict_proba(test[FEATURES])[:, 1]
    threshold = choose_high_recall_threshold(test["high_acuity"], probabilities)
    predictions = (probabilities >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(test["high_acuity"], predictions).ravel()

    imputer: SimpleImputer = pipeline.named_steps["imputer"]
    scaler: StandardScaler = pipeline.named_steps["scaler"]
    classifier: LogisticRegression = pipeline.named_steps["classifier"]
    artifact = {
        "schema_version": 1,
        "model_version": "nhamcs-2022-fever-logistic-v1-shadow",
        "created_at": datetime.now(UTC).isoformat(),
        "approved_for_clinical_use": False,
        "mode": "shadow",
        "target": "recorded_ed_triage_level_1_or_2",
        "dataset": {
            "name": "CDC/NCHS 2022 NHAMCS ED public-use file",
            "url": "https://ftp.cdc.gov/pub/health_statistics/nchs/datasets/NHAMCS/ed2022.zip",
            "sha256": EXPECTED_SHA256,
            "cohort_definition": "ED visits with triage level 1-5, age, and initial temperature",
            "cohort_rows": int(len(frame)),
            "positive_rows": int(frame["high_acuity"].sum()),
            "train_rows": int(len(train)),
            "test_rows": int(len(test)),
        },
        "feature_order": FEATURES,
        "imputation_medians": imputer.statistics_.tolist(),
        "scaler_mean": scaler.mean_.tolist(),
        "scaler_scale": scaler.scale_.tolist(),
        "coefficients": classifier.coef_[0].tolist(),
        "intercept": float(classifier.intercept_[0]),
        "operating_threshold": round(threshold, 6),
        "test_metrics": {
            "roc_auc": round(float(roc_auc_score(test["high_acuity"], probabilities)), 4),
            "average_precision": round(float(average_precision_score(test["high_acuity"], probabilities)), 4),
            "recall": round(float(recall_score(test["high_acuity"], predictions)), 4),
            "precision": round(float(precision_score(test["high_acuity"], predictions, zero_division=0)), 4),
            "specificity": round(float(tn / (tn + fp)), 4),
            "balanced_accuracy": round(float(balanced_accuracy_score(test["high_acuity"], predictions)), 4),
            "true_positive": int(tp),
            "false_positive": int(fp),
            "true_negative": int(tn),
            "false_negative": int(fn),
        },
        "limitations": [
            "Research prototype; not approved for clinical use.",
            "Historical US emergency-department survey data; not a Zentro population.",
            "Predicts recorded triage level, not disease, outcome, or treatment need.",
            "Missing values are median-imputed and may reduce reliability.",
            "Requires external validation, calibration, subgroup evaluation, and prospective silent testing.",
        ],
    }
    ARTIFACT_PATH.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT_PATH.write_text(json.dumps(artifact, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"artifact": str(ARTIFACT_PATH), **artifact["dataset"], **artifact["test_metrics"]}, indent=2))


if __name__ == "__main__":
    main()
