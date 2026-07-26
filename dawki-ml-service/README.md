# Dawki ML service

Research-only shadow inference for the Dawki fever workflow. The service predicts the probability
that a visit with an initial temperature would have been recorded as NHAMCS ED triage level 1 or 2.
It does not diagnose, prescribe, autonomously triage, or control patient-facing actions.

## Reproduce training

```bash
sh scripts/fetch_nhamcs_2022.sh
python3 -m pip install -e '.[train]'
python3 scripts/train.py
```

The fetch script downloads the official CDC/NCHS 2022 NHAMCS public-use archive and verifies its
SHA-256 checksum. V2 training exports `artifacts/fever_high_acuity_logistic_v2.json`; the raw dataset is
ignored by Git.

## Run

```bash
python3 -m pip install -e .
uvicorn dawki_ml.app:app --host 127.0.0.1 --port 8083
```

Or start `dawki-ml` through `podman compose -f compose.dawki.yml up --build dawki-ml` from the
repository root. Health is available at `http://localhost:8083/health` and inference at
`POST /v1/fever-risk/predict`.

Retrain and regenerate the internal evaluation report with `python scripts/train_v2.py`. Run aggregate
feature-drift checks with `python scripts/check_drift.py samples.csv`; it reports PSI warnings at 0.10 and
stop conditions at 0.25 without emitting patient rows.

See [MODEL_CARD.md](MODEL_CARD.md) before interpreting any result. The current held-out performance
is inadequate for clinical use, so every response explicitly sets `approved_for_clinical_use=false`
and `affects_patient_action=false`.
