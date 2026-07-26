from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd


def population_stability_index(expected: list[float], actual: np.ndarray) -> float:
    expected_values = np.clip(np.asarray(expected, dtype=float), 1e-6, None)
    actual_values = np.clip(actual.astype(float), 1e-6, None)
    return float(np.sum((actual_values - expected_values) * np.log(actual_values / expected_values)))


def main() -> None:
    parser = argparse.ArgumentParser(description="Aggregate-only drift check for the Dawki shadow model")
    parser.add_argument("samples", type=Path, help="CSV containing the registered raw model features")
    parser.add_argument("--artifact", type=Path, default=Path(__file__).resolve().parents[1] / "artifacts" / "fever_high_acuity_logistic_v2.json")
    parser.add_argument("--minimum-samples", type=int, default=200)
    args = parser.parse_args()

    artifact = json.loads(args.artifact.read_text(encoding="utf-8"))
    samples = pd.read_csv(args.samples, usecols=artifact["raw_feature_order"])
    if len(samples) < args.minimum_samples:
        raise SystemExit(f"At least {args.minimum_samples} samples are required; received {len(samples)}")

    results = []
    overall = "pass"
    for feature, reference in artifact["drift_reference"].items():
        values = samples[feature].dropna().to_numpy()
        edges = np.asarray(reference["bin_edges"], dtype=float)
        edges[0], edges[-1] = -np.inf, np.inf
        counts, _ = np.histogram(values, bins=edges)
        proportions = counts / max(len(values), 1)
        psi = population_stability_index(reference["bin_proportions"], proportions)
        missing_delta = abs(float(samples[feature].isna().mean()) - reference["missing_rate"])
        status = "stop" if psi >= 0.25 else "warning" if psi >= 0.1 else "pass"
        if status == "stop": overall = "stop"
        elif status == "warning" and overall == "pass": overall = "warning"
        results.append({"feature": feature, "psi": round(psi, 6), "missing_rate_delta": round(missing_delta, 6), "status": status})

    print(json.dumps({
        "model_version": artifact["model_version"], "sample_count": len(samples),
        "overall_status": overall, "contains_patient_rows": False,
        "features": results,
    }, indent=2))
    raise SystemExit(2 if overall == "stop" else 1 if overall == "warning" else 0)


if __name__ == "__main__":
    main()
