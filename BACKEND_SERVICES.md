# Zentro and Dawki backend service catalog

Last verified: 2026-07-23

The system currently contains **four dedicated backend microservices**. The Next.js application also
acts as a server-side backend-for-frontend (BFF), bringing the application-service count to **five**.
PostgreSQL and Redis bring the complete local runtime to **seven components**.

## Component summary

| Component | Kind | Technology | Default port | Source directory | Primary responsibility |
| --- | --- | --- | ---: | --- | --- |
| Zentro Web/BFF | Application service | Next.js, TypeScript | 3000 | `src/` | UI, authentication, authorization, consent, protected APIs, orchestration and operational intelligence |
| Medical retrieval | Backend microservice | Python, FastAPI | 8000 | `backend/` | Approval-gated medical knowledge retrieval and CyborgDB integration |
| Java workflow | Backend microservice | Java 17, Spring Boot | 8081 | `java-service/` | Appointments, clinician reviews, telehealth verification and audit records |
| Dawki workflow | Backend microservice | Python, FastAPI | 8082 | `dawki-service/` | Structured fever intake, deterministic safety rules and permitted workflow actions |
| Dawki ML | Backend microservice | Python, FastAPI | 8083 | `dawki-ml-service/` | Research-only shadow risk inference; it cannot control patient actions |
| PostgreSQL | Datastore | PostgreSQL 16 | 5432 | `compose.dawki.yml` | Production-oriented persistence for tenants, auth, consent, journeys and operational data |
| Redis | Reliability datastore | Redis 7 | 6379 | `compose.dawki.yml` | Shared rate limits and circuit-breaker/reliability state |

## Service communication

```mermaid
flowchart LR
    User[Patient or clinical user] --> Web[Next.js Web and BFF :3000]
    Web --> Retrieval[Medical retrieval :8000]
    Web --> Java[Java workflow :8081]
    Web --> Dawki[Dawki workflow :8082]
    Dawki --> ML[Dawki ML shadow service :8083]
    Web --> Postgres[(PostgreSQL :5432)]
    Web --> Redis[(Redis :6379)]
    Retrieval -. disabled pending approval .-> Cyborg[CyborgDB external API]
    Web -. disabled for clinical use .-> Gemini[Google Gemini external API]
```

## 1. Zentro Web and backend-for-frontend

- **URL:** `http://localhost:3000`
- **Liveness:** `GET /api/health/live`
- **Full readiness:** `GET /api/health/ready`
- **Start:** `npm run dev`
- **Production build:** `npm run build`
- **Important environment variables:** `AUTH_SESSION_SECRET`, `DATABASE_URL`, `REDIS_URL`,
  `JAVA_SERVICE_URL`, `DAWKI_SERVICE_URL`, `DAWKI_ML_URL`, `BACKEND_URL`

Server-side responsibilities include:

- login, signup, email verification, sessions and password recovery;
- role, patient-ownership and pilot-tenant enforcement;
- consent and journey persistence;
- Dawki, scheduling, review and telehealth API orchestration;
- rate limiting, failure handling and security headers;
- PHI-minimized operational events, SLIs, alerts and feedback; and
- deployment-mode, clinical-approval and emergency-pause gates.

## 2. Medical retrieval service

- **URL:** `http://localhost:8000`
- **Health:** `GET /health`
- **Start:** `python backend/run_server.py`
- **Source:** `backend/main.py`
- **Optional future environment:** `CYBORG_API_KEY`, `CYBORG_URL`, `GOOGLE_AI_STUDIO_API_KEY`

Important routes:

| Route | Status and purpose |
| --- | --- |
| `GET /health` | Reports service and external integration configuration |
| `GET /knowledge/medications` | Returns only current, clinically approved medication-information records |
| `POST /search` | Legacy ungoverned search is deliberately disabled |
| `POST /chat` | Ungoverned medical generation is deliberately disabled |
| `POST /ingest` | Deprecated; ingestion is handled by a dedicated script |

This service must not provide patient-specific medication recommendations or dosage instructions.

## 3. Java workflow service

- **URL:** `http://localhost:8081`
- **Health:** `GET /actuator/health`
- **Start:** run `mvn spring-boot:run` from `java-service/`
- **Source:** `java-service/src/main/java/`
- **Environment:** consumed by the BFF through `JAVA_SERVICE_URL`

Primary API groups:

| API group | Responsibility |
| --- | --- |
| `/api/appointments` | Create, list and cancel appointments |
| `/api/clinical-reviews` | Create, acknowledge and resolve urgent/emergency reviews |
| `/api/telehealth-verifications` | Persist doctor-verification sessions and outcomes |
| `/api/audit/events` | Store and retrieve audit events |
| `/api/audit/export` | Access-controlled, signed audit export |

Standalone development can use H2 where configured. The composed production profile uses PostgreSQL,
validates its schema at startup, disables seed data, and passed local migration/runtime validation.
Tenant propagation for legacy Java records remains separate application work.

## 4. Dawki workflow service

- **URL:** `http://localhost:8082`
- **Health:** `GET /health`
- **API documentation:** `GET /docs`
- **Start:** `uvicorn dawki.app:app --app-dir dawki-service/src --host 127.0.0.1 --port 8082`
- **Environment:** consumed by the BFF through `DAWKI_SERVICE_URL`; calls ML through `DAWKI_ML_URL`

Important routes:

| Route | Purpose |
| --- | --- |
| `GET /v1/workflows` | Lists enabled/planned workflows and the active ruleset version |
| `POST /v1/fever/evaluate` | Runs structured deterministic fever safety screening |

The service provides informational care navigation only. Its prototype rules are not clinically approved
for real-patient decisions.

## 5. Dawki ML service

- **URL:** `http://localhost:8083`
- **Health:** `GET /health`
- **Start:** `uvicorn dawki_ml.app:app --app-dir dawki-ml-service/src --host 127.0.0.1 --port 8083`
- **Container definition:** `dawki-ml-service/Containerfile`
- **Environment:** exposed to Dawki through `DAWKI_ML_URL`

Important routes:

| Route | Purpose |
| --- | --- |
| `GET /health` | Reports model version, shadow mode and non-clinical approval status |
| `POST /v1/fever-risk/predict` | Produces a research-only risk signal from structured features |

The ML result is shadow telemetry only. Deterministic rules and human escalation remain authoritative.

## 6. PostgreSQL

- **Address:** `localhost:5432`
- **Container:** `postgres:16-alpine`
- **Configuration:** `compose.dawki.yml`
- **Application environment:** `DATABASE_URL`, `POSTGRES_SSL`, `POSTGRES_POOL_MAX`
- **Migrations:** `npm run db:migrate`

All eight PostgreSQL migrations are applied automatically by the one-shot Compose migration job.
Local file adapters remain available for standalone development and are refused in production for
protected auth, journey, and operational persistence paths.

## 7. Redis

- **Address:** `localhost:6379`
- **Container:** `redis:7-alpine`
- **Configuration:** `compose.dawki.yml`
- **Application environment:** `REDIS_URL`

Redis provides shared counters and reliability state so rate limiting and circuit behavior remain
consistent across multiple web instances.

## External integrations

These are dependencies, not Zentro-owned local services:

| Integration | Current use | Configuration |
| --- | --- | --- |
| CyborgDB | Disabled; not installed in the governed retrieval image pending vendor/PHI approval | `CYBORG_API_KEY`, `CYBORG_URL` |
| Google Gemini | Disabled for clinical use; governed deterministic retrieval remains authoritative | `GOOGLE_AI_STUDIO_API_KEY` |
| SMTP/Gmail | Account OTP and password-recovery email | `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_FROM` |

Never put real credentials in this document, source control, container images or public client-side
environment variables.

The current vendor decisions are maintained in `docs/privacy/VENDOR_REVIEW_REGISTER.md`. No listed external
integration is approved to receive real patient health data in the prototype.

## Podman coverage

The verified `compose.dawki.yml` starts the complete local runtime:

- PostgreSQL and Redis with persistent named volumes;
- a one-shot, repeat-safe PostgreSQL migration job;
- Java scheduling/review/telehealth/audit;
- Dawki workflow and shadow ML;
- governed retrieval; and
- the Next.js web/BFF.

All host ports bind to `127.0.0.1`, application traffic uses a private bridge, and the web service starts
only after database migration and every required health gate succeeds.

## Readiness order

1. Start PostgreSQL and Redis.
2. Apply PostgreSQL migrations.
3. Start Dawki ML, Java, Dawki workflow and medical retrieval.
4. Start the Next.js BFF.
5. Verify each health endpoint and then `http://localhost:3000/api/health/ready`.
6. Run the relevant smoke, security and contract tests before pilot use.
