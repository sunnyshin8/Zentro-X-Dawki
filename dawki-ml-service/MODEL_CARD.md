# Dawki fever high-acuity shadow model

## Intended use

Research-only shadow prediction of whether a US emergency-department visit with a recorded initial
temperature was assigned NHAMCS triage level 1 (immediate) or 2 (emergent). Dawki may evaluate this
signal alongside a fever intake, but the dataset and target are not fever-specific. The prediction is
supplemental telemetry for prototype evaluation and does not control the patient-facing action.

## Dataset

- CDC/NCHS 2022 NHAMCS emergency-department public-use file.
- Cohort: ED visits with a recorded age, initial temperature, and triage level 1–5.
- Inputs: age, temperature, pulse, respiratory rate, blood pressure, oxygen saturation, pain score.
- No names, addresses, record identifiers, diagnosis text, or free text are used.

## Model (v2 shadow)

Median imputation, missingness indicators, clinically neutral piecewise-linear transforms of the recorded
vitals, standardization, class-balanced logistic regression, and sigmoid calibration. The reproducible
split is 60% train, 20% validation, and 20% untouched internal test. Model selection, calibration, and
the high-recall operating threshold use validation data only.

On the internal test split, v2 reached AUROC 0.6925 versus 0.6452 for the original linear baseline on
the same split. Recall was 0.9083, precision 0.1888, Brier score 0.1266, and 10-bin expected calibration
error 0.0108. These are internal research metrics, not clinical performance claims. The artifact includes
age, recorded-sex, and race/ethnicity subgroup reports and feature-distribution drift baselines. Those
reports do not establish fairness or external validity.

## Prohibited use

The model must not diagnose disease, recommend medication or treatment, independently triage a
patient, suppress deterministic red-flag escalation, or delay emergency services. It is not approved
for clinical use. The public-use dataset is historical, US-specific, ED-specific, and not representative
of Zentro users. External validation, subgroup analysis, calibration, clinical review, regulatory review,
clinical review, regulatory assessment, live drift operations, and a prospective silent trial are required
before any clinical decision-support use.
