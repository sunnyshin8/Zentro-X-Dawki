from __future__ import annotations

import json
import math
import sys
from datetime import UTC, datetime
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    balanced_accuracy_score,
    brier_score_loss,
    confusion_matrix,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

sys.path.insert(0, str(Path(__file__).resolve().parent))
from train import FEATURES, RANDOM_STATE, choose_high_recall_threshold, load_public_use_data  # noqa: E402


SERVICE_DIR = Path(__file__).resolve().parents[1]
ARTIFACT_PATH = SERVICE_DIR / "artifacts" / "fever_high_acuity_logistic_v2.json"
REPORT_PATH = SERVICE_DIR / "reports" / "fever_high_acuity_v2_evaluation.json"

HINGES = {
    "age_years": [1, 5, 18, 40, 65, 80],
    "temperature_f": [95, 97, 98.6, 100, 102, 104],
    "pulse_bpm": [50, 80, 100, 120, 140],
    "respiratory_rate": [10, 16, 20, 25, 30],
    "systolic_bp": [80, 90, 100, 120, 140, 160],
    "diastolic_bp": [50, 60, 80, 100],
    "pain_score": [2, 5, 8],
}
OXYGEN_DEFICIT_KNOTS = [85, 90, 92, 95, 98]


def feature_names() -> list[str]:
    names = list(FEATURES) + [f"{name}_missing" for name in FEATURES]
    for name, knots in HINGES.items():
        names.extend(f"{name}_above_{knot:g}" for knot in knots)
    names.extend(f"oxygen_saturation_below_{knot:g}" for knot in OXYGEN_DEFICIT_KNOTS)
    return names + ["shock_index", "pulse_pressure"]


def engineer_features(frame: pd.DataFrame, medians: dict[str, float]) -> np.ndarray:
    rows: list[list[float]] = []
    for _, row in frame.iterrows():
        values = {
            name: float(row[name]) if pd.notna(row[name]) else medians[name]
            for name in FEATURES
        }
        transformed = [values[name] for name in FEATURES]
        transformed.extend(float(pd.isna(row[name])) for name in FEATURES)
        for name, knots in HINGES.items():
            transformed.extend(max(0.0, values[name] - knot) for knot in knots)
        transformed.extend(max(0.0, knot - values["oxygen_saturation"]) for knot in OXYGEN_DEFICIT_KNOTS)
        transformed.extend([
            values["pulse_bpm"] / values["systolic_bp"],
            values["systolic_bp"] - values["diastolic_bp"],
        ])
        rows.append(transformed)
    return np.asarray(rows, dtype=float)


def logit(probabilities: np.ndarray) -> np.ndarray:
    clipped = np.clip(probabilities, 1e-6, 1 - 1e-6)
    return np.log(clipped / (1 - clipped)).reshape(-1, 1)


def expected_calibration_error(labels: pd.Series, probabilities: np.ndarray, bins: int = 10) -> float:
    edges = np.linspace(0, 1, bins + 1)
    total = len(labels)
    error = 0.0
    label_values = labels.to_numpy()
    for index in range(bins):
        upper_inclusive = index == bins - 1
        mask = (probabilities >= edges[index]) & (
            probabilities <= edges[index + 1] if upper_inclusive else probabilities < edges[index + 1]
        )
        if mask.any():
            error += mask.sum() / total * abs(probabilities[mask].mean() - label_values[mask].mean())
    return float(error)


def metrics(labels: pd.Series, probabilities: np.ndarray, threshold: float) -> dict[str, float | int]:
    predictions = (probabilities >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(labels, predictions, labels=[0, 1]).ravel()
    return {
        "roc_auc": round(float(roc_auc_score(labels, probabilities)), 4),
        "average_precision": round(float(average_precision_score(labels, probabilities)), 4),
        "brier_score": round(float(brier_score_loss(labels, probabilities)), 4),
        "expected_calibration_error_10_bin": round(expected_calibration_error(labels, probabilities), 4),
        "recall": round(float(recall_score(labels, predictions)), 4),
        "precision": round(float(precision_score(labels, predictions, zero_division=0)), 4),
        "specificity": round(float(tn / (tn + fp)), 4),
        "balanced_accuracy": round(float(balanced_accuracy_score(labels, predictions)), 4),
        "true_positive": int(tp), "false_positive": int(fp),
        "true_negative": int(tn), "false_negative": int(fn),
    }


def subgroup_report(test: pd.DataFrame, probabilities: np.ndarray, threshold: float) -> list[dict[str, object]]:
    groups = {
        "age:0-17": test["age_years"] < 18,
        "age:18-64": test["age_years"].between(18, 64),
        "age:65+": test["age_years"] >= 65,
        "sex:female": test["sex_code"] == 1,
        "sex:male": test["sex_code"] == 2,
        "race_ethnicity:non_hispanic_white": test["race_ethnicity_code"] == 1,
        "race_ethnicity:non_hispanic_black": test["race_ethnicity_code"] == 2,
        "race_ethnicity:hispanic": test["race_ethnicity_code"] == 3,
        "race_ethnicity:non_hispanic_other": test["race_ethnicity_code"] == 4,
    }
    report: list[dict[str, object]] = []
    for name, mask in groups.items():
        count = int(mask.sum())
        positives = int(test.loc[mask, "high_acuity"].sum())
        if count < 30 or positives < 5 or test.loc[mask, "high_acuity"].nunique() != 2:
            report.append({"group": name, "rows": count, "positive_rows": positives, "status": "insufficient_sample"})
            continue
        result = metrics(test.loc[mask, "high_acuity"], probabilities[mask.to_numpy()], threshold)
        report.append({"group": name, "rows": count, "positive_rows": positives, "status": "reported_not_validated", **result})
    return report


def drift_reference(development: pd.DataFrame) -> dict[str, object]:
    reference: dict[str, object] = {}
    for name in FEATURES:
        values = development[name].dropna()
        quantiles = sorted(set(round(float(value), 6) for value in values.quantile([0, .1, .25, .5, .75, .9, 1])))
        counts, _ = np.histogram(values, bins=quantiles)
        reference[name] = {
            "missing_rate": round(float(development[name].isna().mean()), 6),
            "bin_edges": quantiles,
            "bin_proportions": [round(float(count / len(values)), 6) for count in counts],
        }
    return reference


def main() -> None:
    frame = load_public_use_data()
    development, test = train_test_split(
        frame, test_size=0.20, random_state=RANDOM_STATE, stratify=frame["high_acuity"]
    )
    train, validation = train_test_split(
        development, test_size=0.25, random_state=RANDOM_STATE + 1, stratify=development["high_acuity"]
    )
    medians = {name: float(train[name].median()) for name in FEATURES}
    scaler = StandardScaler()
    train_features = scaler.fit_transform(engineer_features(train, medians))
    validation_features = scaler.transform(engineer_features(validation, medians))
    test_features = scaler.transform(engineer_features(test, medians))

    classifier = LogisticRegression(class_weight="balanced", max_iter=5000, C=0.1, random_state=RANDOM_STATE)
    classifier.fit(train_features, train["high_acuity"])
    validation_raw = classifier.predict_proba(validation_features)[:, 1]

    calibrator = LogisticRegression(max_iter=2000, random_state=RANDOM_STATE)
    calibrator.fit(logit(validation_raw), validation["high_acuity"])
    validation_probability = calibrator.predict_proba(logit(validation_raw))[:, 1]
    threshold = choose_high_recall_threshold(validation["high_acuity"], validation_probability)

    test_raw = classifier.predict_proba(test_features)[:, 1]
    test_probability = calibrator.predict_proba(logit(test_raw))[:, 1]

    baseline = LogisticRegression(class_weight="balanced", max_iter=3000, random_state=RANDOM_STATE)
    baseline_scaler = StandardScaler()
    baseline_train = np.nan_to_num(train[FEATURES].to_numpy(), nan=np.asarray(list(medians.values())))
    baseline_test = np.nan_to_num(test[FEATURES].to_numpy(), nan=np.asarray(list(medians.values())))
    baseline.fit(baseline_scaler.fit_transform(baseline_train), train["high_acuity"])
    baseline_auc = float(roc_auc_score(test["high_acuity"], baseline.predict_proba(baseline_scaler.transform(baseline_test))[:, 1]))

    test_metrics = metrics(test["high_acuity"], test_probability, threshold)
    calibration = {
        "method": "sigmoid_on_validation_split",
        "coefficient": float(calibrator.coef_[0][0]),
        "intercept": float(calibrator.intercept_[0]),
        "uncalibrated_test_brier": round(float(brier_score_loss(test["high_acuity"], test_raw)), 4),
        "calibrated_test_brier": test_metrics["brier_score"],
    }
    artifact = {
        "schema_version": 2,
        "model_version": "nhamcs-2022-fever-engineered-logistic-v2-shadow",
        "created_at": datetime.now(UTC).isoformat(),
        "approved_for_clinical_use": False,
        "mode": "shadow",
        "target": "recorded_ed_triage_level_1_or_2",
        "dataset": {
            "name": "CDC/NCHS 2022 NHAMCS ED public-use file",
            "cohort_rows": len(frame), "positive_rows": int(frame["high_acuity"].sum()),
            "train_rows": len(train), "validation_rows": len(validation), "test_rows": len(test),
            "split_policy": "stratified 60/20/20; model selection and threshold use validation only",
        },
        "raw_feature_order": FEATURES,
        "feature_order": feature_names(),
        "feature_engineering": {"hinges": HINGES, "oxygen_deficit_knots": OXYGEN_DEFICIT_KNOTS},
        "imputation_medians": medians,
        "scaler_mean": scaler.mean_.tolist(), "scaler_scale": scaler.scale_.tolist(),
        "coefficients": classifier.coef_[0].tolist(), "intercept": float(classifier.intercept_[0]),
        "calibration": calibration,
        "operating_threshold": round(float(threshold), 6),
        "test_metrics": test_metrics,
        "same_split_linear_baseline_roc_auc": round(baseline_auc, 4),
        "same_split_roc_auc_improvement": round(float(test_metrics["roc_auc"]) - baseline_auc, 4),
        "subgroup_metrics": subgroup_report(test, test_probability, threshold),
        "drift_reference": drift_reference(development),
        "limitations": [
            "Research-only shadow model; not approved for clinical use and cannot change patient action.",
            "Internal holdout improvement is not external validation.",
            "Target is recorded ED triage level, not disease, outcome, or treatment need.",
            "Subgroup metrics are descriptive and are not a fairness approval.",
            "Historical US ED survey visits are not representative of Zentro users."
        ],
    }
    ARTIFACT_PATH.parent.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT_PATH.write_text(json.dumps(artifact, indent=2) + "\n", encoding="utf-8")
    REPORT_PATH.write_text(json.dumps({
        "status": "offline_internal_evaluation_only",
        "model_version": artifact["model_version"],
        "test_metrics": test_metrics,
        "baseline_roc_auc": artifact["same_split_linear_baseline_roc_auc"],
        "roc_auc_improvement": artifact["same_split_roc_auc_improvement"],
        "calibration": calibration,
        "subgroup_metrics": artifact["subgroup_metrics"],
        "external_validation": "not_started",
        "prospective_silent_evaluation": "not_started",
        "clinical_approval": "blocked_pending_named_owner_and_review",
        "regulatory_assessment": "not_started"
    }, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"artifact": str(ARTIFACT_PATH), **test_metrics,
                      "same_split_baseline_auc": round(baseline_auc, 4),
                      "auc_improvement": artifact["same_split_roc_auc_improvement"]}, indent=2))


if __name__ == "__main__":
    main()
