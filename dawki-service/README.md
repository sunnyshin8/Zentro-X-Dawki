# Dawki Workflow Service

Dawki is Zentro's governed health-workflow engine. It is an original health-tech flow inspired by
the general observe, decide, act, and audit pattern not a Kassi dependency or fork.

This first service owns workflow policy and deterministic safety routing. It does not diagnose,
prescribe, recommend medication, or store patient records.

It also owns the governed platform-assistant boundary at `POST /v1/assistant/respond`. The boundary
screens emergency, prompt-injection, sensitive-data, and clinical requests before retrieval; searches
only the versioned navigation allowlist; validates output independently; and returns citation,
knowledge, policy, schema, and model provenance. External generation is disabled, so unsupported
questions fail closed instead of receiving an uncited answer.

## Current workflow

The first vertical slice is fever intake:

```text
consent -> structured intake -> deterministic safety screen
  -> optional research-only ML shadow signal
  -> missing information
  -> clinician review
  -> emergency escalation
  -> safe appointment offer
```

The safety ruleset is explicitly marked `not-clinically-approved`. A designated clinical owner must
approve and version the rules before this endpoint can be used with patients.

The separate `dawki-ml-service` is trained reproducibly on the official CDC/NCHS 2022 NHAMCS ED
public-use file. Its high-acuity probability is shadow telemetry only: it cannot change or suppress
the deterministic action, and failures are ignored safely. Start it on port 8083 and configure
`DAWKI_ML_URL`; see its model card for dataset, metrics, and limitations.

## Run locally

```bash
python3.12 -m venv .venv
.venv/bin/pip install -e .
.venv/bin/uvicorn dawki.app:app --reload --port 8082
```

API documentation is available at `http://localhost:8082/docs`.

The Next.js server connects through `DAWKI_SERVICE_URL` (default `http://localhost:8082`) and
`DAWKI_SERVICE_TIMEOUT_MS` (default `3000`). The development intake page is available at
`/dawki/fever`; its server-side proxy is `/api/dawki/fever`.

## Test

The engine tests use the standard library and can run without installing pytest:

```bash
PYTHONPATH=src python3.12 -m unittest discover -s tests -v
PYTHONPATH=src python3.12 scripts/evaluate_assistant.py
```

## Service boundaries

- **Next.js** collects consent and structured intake and renders the returned safe action.
- **Dawki** validates legal state transitions and produces an action recommendation plus a
  PHI-minimized audit envelope.
- **Java scheduling service** owns appointments and persists audit events.
- **Python retrieval service** will provide curated, versioned knowledge only after safety screening.
- **A clinician** owns clinical protocol approval and all high-risk decisions.

The API is currently stateless. PostgreSQL-backed journey persistence and idempotent action execution
belong in the next slice, before connecting the workflow to patient-facing screens.
