# Zentro + Dawki

Healthcare workflows reachable from anywhere in seconds, through one connected action.

Zentro is the patient and clinical operations platform. Dawki is its governed health-workflow
intelligence layer: it accepts structured information, applies versioned safety rules, connects patients
to appointments and telehealth, creates human-review work, and correlates patient-facing problems with
service health.

> **Prototype and NO-GO notice**
>
> Dawki provides informational care navigation only. The current fever protocol and ML model are not
> clinically approved. Do not use this repository for diagnosis, prescribing, dosage selection, treatment
> decisions, emergency substitution, or real-patient deployment until the clinical, privacy, security,
> operational, and regulatory gates in [DAWKI_TODO.md](DAWKI_TODO.md) are closed by accountable humans.

## The story

Accessing care should not require navigating disconnected chat tools, appointment systems, video links,
support queues, and paper records. Zentro brings those actions into one patient journey. Dawki watches the
journey, recognizes the requested workflow, applies deterministic safety boundaries, and routes the next
step to the right system or person.

The product began with the observation-and-action idea found in operational intelligence platforms, then
changed the center of gravity for health technology:

- observe clinical operations, patient-safety signals, and platform reliability;
- detect risky or broken journeys without inventing a diagnosis;
- connect the problem to scheduling, telehealth, support, audit, and service events;
- recommend or execute a bounded operational action; and
- preserve clinician control, consent, provenance, and override history.

The first narrow workflow is fever care navigation. The platform is designed to grow into a clinic-owned,
multi-workflow system only after the first workflow is reviewed, validated, and operated safely.

## What is implemented

### Patient experience

- Email/password signup with full name, international mobile number, email OTP verification, password
  strength feedback, password confirmation, login, logout, forgot password, and reset password.
- Signed `HttpOnly`, `SameSite=Lax` sessions with protected pages and APIs.
- A private patient dashboard with Dawki, appointments, telehealth, health records, and clinician-community
  application entry points.
- Structured fever intake using Fahrenheit-first entry, measurement method, duration, progression,
  selectable/custom symptoms, safety flags, and optional home vitals.
- Immediate deterministic routing for incomplete, routine, urgent, and emergency journeys.
- Real Java-backed appointment availability, explicit slot confirmation, persistence, duplicate-slot refusal,
  ownership-scoped reads, and cancellation.
- Telehealth meeting setup plus private, patient-owned consultation history and clinician-reviewed summaries.
- Health-document upload for current/older prescriptions, CBC reports, lipid profiles, other lab reports,
  discharge summaries, and other records.
- Verified-only document statistics; uploaded content never trains Dawki or changes routing automatically.
- Caregiver/guardian invitations with scoped permissions, acceptance, decline, and revocation.
- Consent controls, consent history, withdrawal, data export, and tracked access/correction/erasure requests.
- A governed support assistant for platform navigation and appointment booking.

### Clinician and operations experience

- Clinician-community application with credential fields, email verification, and pending-review status.
- Persisted urgent/emergency clinical review queue with legal state transitions.
- Immutable original Dawki recommendation, clinician resolution, optional override, mandatory override reason,
  clinician identity, ruleset, correlation, and audit context.
- Telehealth doctor-verification states: requested, in consultation, verified, and needs follow-up.
- Consented document-review queue with mandatory notes and verify/reject actions.
- Restricted prototype operations dashboard for the allowlisted demo clinician only.
- Patient-journey alerts for failed/retried booking, abandoned intake, missed follow-up, review-SLA breach,
  audit gaps, and downstream service failures.
- Bounded operational actions: safe retry queue, support routing, clinician alert, and operations alert.
- PHI-minimized SLIs for availability, latency, completion, escalation, review coverage, audit coverage,
  abandonment, booking completion, and structured satisfaction.

### Dawki workflow intelligence

- Typed consent, intake, journey state, risk, action, immediate-action, audit, retrieval, citation, and model
  trace contracts.
- Explicit workflow state machine with illegal-transition refusal.
- Versioned deterministic fever rules for routine, elevated, urgent, and emergency navigation.
- Emergency presentation plus highest-priority human escalation; emergency journeys cannot wait for video.
- Persisted idempotency and request-hash conflict detection for fever evaluation.
- Governed assistant boundary with emergency, prompt-injection, sensitive-data, and clinical-request screening
  before retrieval.
- Versioned allowlisted navigation knowledge, citations, output validation, and unsupported-answer refusal.
- Medication information schema and approval workflow; no medication record is patient-retrievable until a
  qualified clinician approves it.
- Safe behavior when Dawki, scheduling, audit, ML, or clinician-review services are unavailable.

### Connected care

- FHIR R4 capability, `Patient`, `RelatedPerson`, `Consent`, `Bundle`, and `OperationOutcome` boundaries.
- Fail-closed EHR, laboratory, and telehealth partner adapters with HTTPS, managed token, timeout, retry,
  circuit breaker, correlation, resource allowlist, and approval gates.
- Consent-aware PHI-minimized appointment email notifications.
- SMS and WhatsApp remain disabled until approved providers and health-data terms exist.
- External partner activation remains disabled until a clinic selects and approves real integrations.

## End-to-end journeys

### Fever navigation

```mermaid
flowchart LR
    A[Authenticated patient] --> B[Explicit care-navigation consent]
    B --> C[Structured fever intake]
    C --> D[Dawki deterministic safety rules]
    D -->|Missing fields| E[Request information]
    D -->|Routine| F[Offer live appointments]
    D -->|Urgent| G[Persist clinician review]
    D -->|Emergency| H[Show emergency instructions]
    H --> I[Highest-priority clinical alert]
    G --> J[Clinician acknowledge / resolve / override]
    F --> K[Patient confirms Java-backed slot]
    G --> L[Optional telehealth verification]
    D -. shadow only .-> M[Research ML telemetry]
    C --> N[Audit + operational events]
    J --> N
    K --> N
```

The research ML signal cannot downgrade a deterministic rule, suppress escalation, change a patient-facing
action, or delay emergency instructions.

### Governed assistant and appointment booking

1. Validate and normalize the message.
2. Screen emergency language first.
3. Block prompt injection, identifier-like sensitive data, diagnosis requests, and medication/dosage requests.
4. For appointment intent, load live Java scheduling availability for the signed-in patient.
5. Show slots and require explicit patient selection before booking.
6. For platform questions, retrieve only versioned allowlisted navigation content.
7. Validate the response, attach citations/provenance, and audit the decision.
8. Fail closed with human-support/navigation options if Dawki is unavailable.

### Health-document workflow

1. The patient selects a document category and optional report date.
2. The patient explicitly consents to private storage and authorized clinician review.
3. The server enforces PDF/JPEG/PNG allowlisting, 10 MB limit, normalized names, byte-signature agreement,
   generated storage keys, SHA-256 integrity, and exact duplicate refusal.
4. The file is owner/tenant scoped and available only through an audited attachment handler.
5. A consented clinician reviews the original and records a mandatory verify/reject note.
6. Only verified categories contribute to patient statistics.
7. Consent withdrawal immediately blocks clinician access.

Prototype files are signature-validated but not malware-scanned. Production upload is intentionally disabled
until approved malware scanning/CDR, encrypted object storage, retention, backup, restore, and incident evidence
are connected. See [docs/HEALTH_DOCUMENT_WORKFLOW.md](docs/HEALTH_DOCUMENT_WORKFLOW.md).

## Clinical safety and ML status

The deterministic protocol is versioned as `fever-prototype-0.1-not-clinically-approved`. Its immutable
snapshot, checksum-bound approval record, proposed release gates, and sign-off form live in
[clinical-governance/](clinical-governance/).

The synthetic engineering corpus contains 18 routine, urgent, emergency, ambiguous, pediatric, pregnancy,
immunocompromised, threshold-boundary, and multi-rule cases. Passing that corpus proves implementation
conformance, not clinical validity.

The v2 research shadow model uses the CDC/NCHS 2022 NHAMCS emergency-department public-use file. It predicts
recorded ED triage level 1/2 from structured vitals; it does not predict a diagnosis, treatment, or outcome.

| Internal metric | Result |
| --- | ---: |
| Same-split original linear baseline AUROC | 0.6452 |
| V2 untouched internal-test AUROC | 0.6925 |
| AUROC improvement | +0.0473 |
| Recall at validation-selected threshold | 0.9083 |
| Precision | 0.1888 |
| Brier score after sigmoid calibration | 0.1266 |
| 10-bin expected calibration error | 0.0108 |
| Pediatric subgroup recall | 0.6053 — release blocker |

The model remains shadow-only. External validation, target-population validation, live drift operations,
prospective silent evaluation, fairness remediation, clinical approval, and regulatory assessment are not
complete. See [MODEL_CARD.md](dawki-ml-service/MODEL_CARD.md) and the
[evaluation report](dawki-ml-service/reports/fever_high_acuity_v2_evaluation.json).

## Safety boundary

| Dawki may | Dawki must not |
| --- | --- |
| Collect consented structured workflow inputs | Diagnose a disease or condition |
| Detect implemented prototype red flags | Prescribe or recommend a medicine or dosage |
| Display clinic-approved emergency instructions | Replace emergency services or clinician judgment |
| Route to appointments, support, telehealth, or review | Use the shadow ML score to control care |
| Retrieve approved, versioned informational content | Fall back to unreviewed medicine data |
| Correlate PHI-minimized workflow and service events | Put symptoms, reports, notes, or identifiers in logs |
| Preserve recommendation and human-override provenance | Claim HIPAA, DPDP, ABDM, clinical, or regulatory approval |

## Architecture

```mermaid
flowchart TB
    User[Patient / guardian / clinician / support / admin] --> Web[Zentro Web + BFF\nNext.js :3000]
    Web --> Dawki[Dawki workflow\nFastAPI :8082]
    Dawki -. shadow signal .-> ML[Dawki ML\nFastAPI :8083]
    Web --> Java[Java workflow\nSpring Boot :8081]
    Web --> Retrieval[Medical retrieval\nFastAPI :8000]
    Web --> PG[(PostgreSQL :5432)]
    Web --> Redis[(Redis :6379)]
    Retrieval -. disabled unless approved .-> Cyborg[CyborgDB]
    Web -. non-clinical / disabled by policy .-> Gemini[Google Gemini]
    Web -. consented PHI-minimized messages .-> SMTP[SMTP email]
    Web -. approved adapters only .-> Partners[EHR / lab / telehealth]
```

The repository contains four dedicated backend microservices plus the Next.js backend-for-frontend.

| Component | Technology | Port | Responsibility |
| --- | --- | ---: | --- |
| Zentro Web/BFF | Next.js 16, React 19, TypeScript, MUI 7 | 3000 | UI, auth, consent, protected APIs, orchestration, operational intelligence, document store boundary |
| Medical retrieval | Python, FastAPI | 8000 | Approval-gated medical knowledge retrieval; legacy ungoverned chat/search disabled |
| Java workflow | Java 17, Spring Boot | 8081 | Appointments, clinical reviews, telehealth verification, audit chain/export |
| Dawki workflow | Python 3.12, FastAPI, Pydantic | 8082 | State machine, fever rules, immediate actions, governed retrieval assistant |
| Dawki ML | Python 3.12, FastAPI | 8083 | Research-only calibrated shadow inference |
| PostgreSQL | PostgreSQL 16 | 5432 | Production-oriented tenant/auth/consent/journey/operations/privacy/document persistence |
| Redis | Redis 7 | 6379 | Distributed rate limits and circuit-breaker state |

See [BACKEND_SERVICES.md](BACKEND_SERVICES.md) for endpoints, startup order, and dependencies.

## Security, privacy, and reliability

### Identity and authorization

- Passwords use `scrypt` with per-user salts; plaintext passwords are never stored.
- OTPs are hashed, expire after ten minutes, and have attempt/rate limits.
- Sessions are HMAC-signed `HttpOnly` cookies with version-based invalidation.
- Protected APIs derive patient and actor identity from the verified session, not request bodies.
- Server-side patient ownership, role, tenant, clinician, guardian, and delegated-permission checks are applied.
- Privileged MFA and administrator clinician approval remain production blockers.

### Consent and data rights

- Append-only consent history records purpose, policy version, state, timestamp, and correlation context.
- Withdrawal blocks new care-navigation, telehealth, communication, or document-review processing as applicable.
- Self-service JSON export carries a SHA-256 response checksum and excludes passwords, salts, OTPs, sessions,
  service credentials, and internal document-storage identifiers.
- Access, correction, and erasure requests enter a tracked ledger; deletion is not automatic when legal or
  clinical retention may apply.
- Data minimization, retention, export, incident, breach, backup, and recovery baselines are documented.

### Application and file security

- Strict Zod/Pydantic request and downstream-response contracts.
- Pre-retrieval prompt-injection, sensitive-data, emergency, and clinical-boundary checks.
- Independent output safety validation and unsupported-answer refusal.
- Security headers, no-store handling for protected responses, bounded input sizes, and rate limits.
- Upload extension/MIME/signature agreement, generated identifiers, size limits, owner scoping, attachment-only
  downloads, CSP sandbox, `nosniff`, integrity hashes, and duplicate refusal.
- Production health-document upload remains blocked without malware scanning/CDR and approved encrypted storage.

### Reliability and audit

- Per-service timeouts, bounded safe-read retry, non-retried mutations, circuit breakers, and explicit `503`
  failure states.
- Redis-backed distributed reliability state in shared deployments; production fails closed if required
  protection is unavailable.
- Idempotency and persisted request hashes prevent silent duplicate fever evaluations.
- W3C trace propagation and correlation IDs connect workflow, service, audit, and operations events.
- PHI-safe structured logs redact names, contact data, symptoms, notes, medications, diagnoses, bodies, and
  raw downstream responses.
- Audit events form a SHA-256 chain; authorized exports use a separate HMAC signing key.
- Emergency pause and prototype/shadow/patient deployment modes are enforced in readiness and intake gates.

### Compliance position

The repository contains engineering mappings and readiness controls, not a certification or legal opinion.

- US ePHI deployment is `NO-GO` pending HIPAA applicability counsel, customer scope, BAAs, subcontractor
  review, infrastructure evidence, and accountable approval.
- India deployment is `NO-GO` pending qualified DPDP/ABDM applicability review, notices, children controls,
  grievance ownership, retention, locations, vendor terms, and participation decisions.
- No external AI, public telehealth, messaging, storage, or retrieval vendor is currently approved to receive
  real patient health data.
- Previously exposed or shared credentials must be revoked and rotated before any shared deployment.

Read the scoped assessments under [docs/compliance/](docs/compliance/) and [docs/privacy/](docs/privacy/).

## Main application routes

| Route | Audience | Purpose |
| --- | --- | --- |
| `/` | Public | Product landing page and safety positioning |
| `/signup`, `/login`, `/forgot-password` | Public | Account and recovery flows |
| `/dashboard` | Authenticated | Patient dashboard or allowlisted synthetic operations dashboard |
| `/dawki/fever` | Authenticated | Structured fever-navigation workflow |
| `/appointments` | Authenticated | Appointment management |
| `/telehealth` | Authenticated | Video setup and consultation history |
| `/health-records` | Authenticated patient | Private prescription/lab/report upload and verified statistics |
| `/guardians` | Authenticated | Caregiver delegation |
| `/privacy` | Authenticated | Consent and data-rights controls |
| `/clinician/reviews` | Clinician/admin | Dawki urgent/emergency review queue |
| `/clinician/health-records` | Clinician/admin | Consented document review |
| `/clinician` | Clinician/admin | Clinical prototype tooling |
| `/clinician-signup` | Public | Clinician-community application |
| `/about`, `/terms`, `/privacy-policy`, `/contact` | Public | Mission, boundaries, notices, and support |

## Repository layout

```text
Zentro/
├── src/app/                       Next.js pages and API routes
├── src/components/                shared UI and operational components
├── src/services/                  auth, consent, reliability, integrations, stores, orchestration
├── backend/                       approval-gated medical retrieval service
├── java-service/                  Spring Boot scheduling/review/telehealth/audit service
├── dawki-service/                 deterministic workflow and governed assistant service
├── dawki-ml-service/              shadow model, training, evaluation, drift tooling
├── clinical-governance/           protocol snapshot, approval record, release gates, sign-off
├── knowledge-base/                versioned medication-information publishing boundary
├── migrations/postgres/           ordered PostgreSQL migrations
├── contracts/                     cross-service contracts
├── scripts/                       smoke, security, migration, privacy, audit, backup tooling
├── docs/                          current technical, safety, privacy, compliance and operations docs
├── complete-documentation/        historical notes; not current attestations
├── config/env.example             credential-free environment template
├── compose.dawki.yml              Podman Compose for the complete local stack
├── BACKEND_SERVICES.md            backend catalog
├── SETUP.md                       compact local setup
└── DAWKI_TODO.md                  authoritative delivery status and blockers
```

## Local setup

### Prerequisites

- Node.js 22 and npm
- Python 3.12
- Java 17 and Maven 3.9+
- Podman with a working macOS/Linux machine

### 1. Install and configure

```bash
npm install
cp config/env.example .env
openssl rand -hex 32
```

Put the generated secret in `.env` as `AUTH_SESSION_SECRET`. Add a dedicated SMTP account and app
password only if testing real OTP email. Never commit `.env`, `.env.local`, app passwords, API keys, database
credentials, or secret-manager output.

### 2. Start the complete local stack with Podman

```bash
podman machine init --cpus 4 --memory 6144 --disk-size 50 zentro-podman  # first time only
podman machine start zentro-podman
podman system connection default zentro-podman
npm run infra:config
npm run infra:build
npm run infra:up
npm run infra:status
```

`compose.dawki.yml` builds and starts the web/BFF, Java workflow service, Dawki workflow service,
shadow ML service, governed retrieval service, PostgreSQL, and Redis. It applies the ordered PostgreSQL
migrations before the application services start.

Verify every health endpoint after startup:

```bash
npm run infra:ready
```

The bundled database and session secrets are local-only. Override them in `.env` for any shared environment.
Production still requires TLS, encrypted managed data services, and managed secret storage.

### 3. Optional: start application services without containers

Terminal 1 — Dawki:

```bash
python3 -m venv .venv-dawki
source .venv-dawki/bin/activate
pip install -e 'dawki-service[dev]'
uvicorn dawki.app:app --app-dir dawki-service/src --host 127.0.0.1 --port 8082
```

Terminal 2 — Java workflow:

```bash
cd java-service
mvn spring-boot:run
```

Terminal 3 — web:

```bash
npm run dev
```

Open `http://localhost:3000`.

The medical retrieval service on port `8000` is optional for the current navigation-only workflow and must
remain fail-closed for clinical use unless its records and vendor path are approved.

### 5. Check health

| Check | URL |
| --- | --- |
| Web liveness | `http://localhost:3000/api/health/live` |
| Full readiness | `http://localhost:3000/api/health/ready` |
| Java | `http://localhost:8081/actuator/health` |
| Dawki | `http://localhost:8082/health` |
| Dawki OpenAPI | `http://localhost:8082/docs` |
| Dawki ML | `http://localhost:8083/health` |
| Medical retrieval | `http://localhost:8000/health` |

Development readiness requires Java, Dawki, and ML. Production readiness additionally requires PostgreSQL,
Redis, strong secrets, TLS, at-rest encryption evidence, managed secret storage, and release gates.

## Environment groups

Use [config/env.example](config/env.example) as the source of truth.

| Group | Main variables |
| --- | --- |
| Authentication and email | `AUTH_SESSION_SECRET`, `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_FROM` |
| Persistence and reliability | `DATABASE_URL`, `POSTGRES_SSL`, `REDIS_URL`, pool settings |
| Internal services | `JAVA_SERVICE_URL`, `DAWKI_SERVICE_URL`, `DAWKI_ML_URL`, `BACKEND_URL` |
| Deployment safety | `DAWKI_DEPLOYMENT_MODE`, `DAWKI_PILOT_PAUSED`, owner/tenant/approval fields |
| Encryption and secrets | `TLS_ENFORCED`, `DATA_AT_REST_ENCRYPTION_CONFIRMED`, `SECRET_PROVIDER`, mounted secret files |
| Audit and recovery | audit export keys, backup directory/encryption, named incident owners |
| Partner integrations | EHR/lab/telehealth URL, token, and explicit approval flag |

Never place a secret in a `NEXT_PUBLIC_*` variable. Browser-exposed variables are not secret.

## Verification

Core build checks:

```bash
npx tsc --noEmit
npm run lint
npm run build
npm audit --audit-level=high
```

Targeted suites:

```bash
npm run test:auth
npm run test:consent
npm run test:security
npm run test:chat-security
npm run test:chat-appointments
npm run test:contracts
npm run test:dashboard-isolation
npm run test:operations
npm run test:pilot-readiness
npm run test:privacy-rights
npm run test:vendor-boundary
npm run test:connected-care
npm run test:compliance-claims
npm run test:retrieval-ai
npm run test:clinical-governance
npm run test:health-documents
```

Some live suites require the web, Java, Dawki, and ML services. Java tests run with Maven from
`java-service/`. Python tests are under `dawki-service/tests/` and `dawki-ml-service/tests/`.

Operational commands:

```bash
npm run operations:owners:check
npm run audit:review
npm run backup:postgres
npm run backup:verify
npm run privacy:retention:preview
# Apply only after authorized review:
RETENTION_APPLY=true npm run privacy:retention:apply
```

## Production and pilot gates

Engineering is not the final approver. Before any real-patient pilot, all of the following remain required:

1. Select one clinic, tenant, jurisdiction, population, exclusions, and downtime route.
2. Appoint a qualified clinical safety owner and independent reviewer.
3. Review and sign every fever rule, threshold, message, escalation, and release threshold.
4. Remediate the pediatric ML gap; complete external validation, fairness work, prospective silent evaluation,
   and regulatory assessment.
5. Complete privileged MFA, administrator provisioning, tenant propagation, and access review.
6. Select managed PostgreSQL/Redis/object storage, prove encryption, migrate secrets, rotate exposed keys,
   and validate backup/restore and failover.
7. Execute vendor agreements and approve every AI, email, storage, telehealth, EHR, and laboratory path that
   may process health data.
8. Run load, failure-injection, incident, breach, downtime, audit, and disaster-recovery exercises.
9. Obtain clinical, privacy, security, operations, product, legal, and regulatory sign-off.

The patient-mode gate and emergency pause behavior are documented in
[docs/pilot/MVP_PILOT_READINESS.md](docs/pilot/MVP_PILOT_READINESS.md). The authoritative remaining-work list
is [DAWKI_TODO.md](DAWKI_TODO.md).

## Roadmap

### MVP hardening

- Finish action-wide idempotency, transactional outbox, and reconciliation.
- Complete tenant propagation and administrator-controlled privileged provisioning with MFA.
- Expand API, property, browser, isolation, load, failure, backup/restore, and incident tests.
- Connect approved malware scanning/CDR and encrypted production document storage.
- Validate PostgreSQL/Redis migrations and recovery on selected infrastructure.

### Clinically governed pilot

- Close the protocol, owner, validation, safety-threshold, fairness, regulatory, and clinic-operation gates.
- Run approved scenarios and prospective silent shadow evaluation.
- Measure safety, resolution time, escalation, booking completion, abandonment, review coverage, audit coverage,
  and satisfaction under named operational ownership.

### Platform expansion

- Multi-tenant clinic protocol and configuration isolation.
- Approved EHR/EMR, laboratory, telehealth, and ABDM/FHIR integrations.
- Clinician-verified structured lab-document extraction with provenance and correction workflows.
- Scheduled reminders with approved channels and content.
- Longitudinal quality and patient-journey analytics.
- Model/protocol registry operations, rollback, and continuous drift monitoring.
- Medication/refill administration only after separate clinical and regulatory approval.

## Documentation map

| Topic | Document |
| --- | --- |
| Principal system design and complete API architecture | [complete-documentation/ZENTRO_PRINCIPAL_SYSTEM_DESIGN.md](complete-documentation/ZENTRO_PRINCIPAL_SYSTEM_DESIGN.md) |
| Delivery status and blockers | [DAWKI_TODO.md](DAWKI_TODO.md) |
| Backend catalog | [BACKEND_SERVICES.md](BACKEND_SERVICES.md) |
| Local setup | [SETUP.md](SETUP.md) |
| Authentication | [docs/DAWKI_AUTH.md](docs/DAWKI_AUTH.md) |
| Reliability | [docs/DAWKI_RELIABILITY.md](docs/DAWKI_RELIABILITY.md) |
| Health documents | [docs/HEALTH_DOCUMENT_WORKFLOW.md](docs/HEALTH_DOCUMENT_WORKFLOW.md) |
| Data and audit | [docs/operations/DATA_AUDIT_FOUNDATION.md](docs/operations/DATA_AUDIT_FOUNDATION.md) |
| Operational intelligence | [docs/operations/OPERATIONAL_INTELLIGENCE.md](docs/operations/OPERATIONAL_INTELLIGENCE.md) |
| Incident, breach, continuity | [docs/operations/INCIDENT_CONTINUITY_AND_BREACH_PLAN.md](docs/operations/INCIDENT_CONTINUITY_AND_BREACH_PLAN.md) |
| Production foundation | [docs/PRODUCTION_FOUNDATION.md](docs/PRODUCTION_FOUNDATION.md) |
| Pilot readiness | [docs/pilot/MVP_PILOT_READINESS.md](docs/pilot/MVP_PILOT_READINESS.md) |
| Privacy data map | [docs/PRIVACY_DATA_MAP.md](docs/PRIVACY_DATA_MAP.md) |
| Data lifecycle | [docs/privacy/DATA_LIFECYCLE_POLICY.md](docs/privacy/DATA_LIFECYCLE_POLICY.md) |
| Encryption and secrets | [docs/privacy/ENCRYPTION_AND_SECRET_MANAGEMENT.md](docs/privacy/ENCRYPTION_AND_SECRET_MANAGEMENT.md) |
| Vendor decisions | [docs/privacy/VENDOR_REVIEW_REGISTER.md](docs/privacy/VENDOR_REVIEW_REGISTER.md) |
| India DPDP/ABDM mapping | [docs/privacy/INDIA_DPDP_ABDM_CONTROL_MAP.md](docs/privacy/INDIA_DPDP_ABDM_CONTROL_MAP.md) |
| HIPAA/BA assessment | [docs/compliance/HIPAA_APPLICABILITY_AND_BA_ASSESSMENT.md](docs/compliance/HIPAA_APPLICABILITY_AND_BA_ASSESSMENT.md) |
| Verified claims policy | [docs/compliance/VERIFIED_CLAIMS_POLICY.md](docs/compliance/VERIFIED_CLAIMS_POLICY.md) |
| Connected care/FHIR | [docs/integrations/CONNECTED_CARE.md](docs/integrations/CONNECTED_CARE.md) |
| Clinical governance | [clinical-governance/README.md](clinical-governance/README.md) |

## Contribution expectations

- Preserve the informational-only clinical boundary.
- Do not add diagnosis, prescribing, dosage, treatment, or medication recommendation behavior.
- Do not send health information to an unapproved external vendor.
- Keep identity and ownership server-derived; never trust a patient ID from a client mutation.
- Add strict request/response contracts, fail-closed behavior, PHI-safe audit evidence, and proportionate tests.
- Update [DAWKI_TODO.md](DAWKI_TODO.md) and current documentation with every material change.
- Never mark a clinical, privacy, legal, regulatory, infrastructure, or operational approval complete on behalf
  of its accountable human owner.

## Current release evidence

The latest verified local state includes:

- optimized Next.js production build: 71 routes;
- Dawki workflow/assistant tests: 26 passing;
- Dawki ML inference tests: 2 passing;
- Java workflow tests: 14 passing;
- end-to-end health-document upload/isolation/review/withdrawal smoke: passing; and
- clinical-governance checksum, red-flag corpus, TypeScript, ESLint, and targeted security smoke checks: passing.

These results establish repository behavior in the tested environment. They are not clinical validation,
regulatory clearance, compliance certification, penetration-test evidence, or production approval.
