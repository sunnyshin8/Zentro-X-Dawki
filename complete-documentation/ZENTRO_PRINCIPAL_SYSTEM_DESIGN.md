# Zentro + Dawki — Principal System Design

**Document label:** `ARCHITECTURE / SECURITY / API / CURRENT-STATE`  
**Architecture level:** Principal system architecture  
**System:** Zentro connected-care platform with Dawki workflow intelligence  
**Version:** 1.0  
**Last verified:** 2026-07-21  
**Status:** Prototype architecture; not a clinical, legal, regulatory, or production-readiness attestation

> Dawki is an informational care-navigation and workflow-orchestration system. The current fever protocol
> and shadow ML model are not clinically approved. They must not diagnose, prescribe, select treatment,
> replace emergency services, or control real-patient care. External AI and partner integrations are
> fail-closed for protected health data unless their explicit approval gates are satisfied.

## 1. Executive architecture statement

Zentro is a role-aware healthcare workflow platform. Its Next.js application is both the presentation
layer and a backend-for-frontend (BFF). The browser never calls internal microservices, databases, model
providers, SMTP, or partner systems directly. Every protected request enters through the BFF, where
authentication, tenant and resource authorization, consent, validation, rate limits, operational policy,
and audit context are applied before orchestration.

Dawki is the bounded workflow-intelligence layer. Deterministic, versioned rules remain authoritative for
the fever prototype. The ML service is shadow-only telemetry, and clinician review is the human authority
for clinical escalation and overrides. The Java service owns appointments, clinical reviews, telehealth
verification, and the tamper-evident audit chain. PostgreSQL is the production persistence boundary;
Redis carries distributed rate-limit and circuit-breaker state.

### Architectural priorities

1. **Patient safety before automation:** emergency presentation and escalation cannot wait for AI or video.
2. **Server-side trust decisions:** the browser is untrusted; identity and authorization are re-evaluated.
3. **Minimum necessary data:** workflow events and logs exclude symptoms, files, notes, and identifiers.
4. **Human authority:** models and rules cannot silently replace clinician review or override provenance.
5. **Fail closed:** protected operations stop when identity, consent, persistence, or approved integrations fail.
6. **Traceable changes:** versions, correlations, idempotency, original decisions, and overrides are retained.
7. **Explicit deployment gates:** a coded feature is not equivalent to clinical or production approval.

## 2. Diagram legend

```mermaid
flowchart LR
    actor[Human actor]
    ui[Frontend / browser]
    svc[Trusted application service]
    safety[Safety or policy control]
    data[(Protected data store)]
    ext[External or partner system]
    blocked[Disabled / NO-GO path]

    classDef actor fill:#E0F2FE,stroke:#0369A1,color:#0C4A6E,stroke-width:2px;
    classDef ui fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
    classDef svc fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px;
    classDef safety fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
    classDef data fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px;
    classDef ext fill:#F3F4F6,stroke:#6B7280,color:#1F2937,stroke-width:2px;
    classDef blocked fill:#FEE2E2,stroke:#DC2626,color:#7F1D1D,stroke-width:2px,stroke-dasharray:5 5;

    class actor actor;
    class ui ui;
    class svc svc;
    class safety safety;
    class data data;
    class ext ext;
    class blocked blocked;
```

**Line meaning:** solid arrows are active synchronous paths; dotted arrows are shadow, external, or
approval-gated paths. Red nodes are disabled or release-blocked.

## 3. Full-system context design

```mermaid
flowchart TB
    Patient[Patient]
    Guardian[Caregiver / guardian]
    Clinician[Clinician]
    Ops[Support / operations / administrator]

    subgraph PublicZone[Public network]
        Browser[Responsive web client]
    end

    subgraph EdgeZone[Application edge and policy boundary]
        Proxy[Next.js proxy<br/>session and coarse role gate]
        BFF[Zentro Web + BFF<br/>Next.js 16 / TypeScript :3000]
        Policy[Route policy<br/>ownership + tenant + consent + pilot gates]
    end

    subgraph ServiceZone[Private application-service network]
        Dawki[Dawki workflow<br/>FastAPI :8082]
        Java[Java workflow<br/>Spring Boot :8081]
        Retrieval[Medical retrieval<br/>FastAPI :8000]
        ML[Dawki ML<br/>shadow inference :8083]
        Reliability[Timeout + retry + circuit breaker<br/>idempotency + correlation]
        Audit[Audit adapter<br/>PHI minimization + hash chain]
    end

    subgraph DataZone[Protected data zone]
        PG[(PostgreSQL 16<br/>system of record)]
        Redis[(Redis 7<br/>distributed reliability state)]
        DevFiles[(Development-only file adapters)]
        ObjectStore[(Approved encrypted object store<br/>not yet connected)]
    end

    subgraph ExternalZone[External systems — gated]
        SMTP[SMTP email]
        Gemini[Google Gemini<br/>non-clinical assistant]
        Cyborg[CyborgDB<br/>retrieval backend]
        Partners[EHR / EMR / lab / telehealth<br/>FHIR partner gateways]
        Emergency[Local emergency services<br/>human-initiated contact]
    end

    Patient --> Browser
    Guardian --> Browser
    Clinician --> Browser
    Ops --> Browser
    Browser -->|HTTPS + secure session cookie| Proxy
    Proxy --> BFF
    BFF --> Policy
    Policy --> Reliability
    Reliability --> Dawki
    Reliability --> Java
    Reliability --> Retrieval
    Dawki -. shadow only .-> ML
    BFF --> Audit
    BFF --> PG
    BFF --> Redis
    Java --> PG
    BFF -. local development only .-> DevFiles
    BFF -. production upload gate .-> ObjectStore
    BFF -. consented minimum message .-> SMTP
    BFF -. screened non-clinical request .-> Gemini
    Retrieval -. approved knowledge only .-> Cyborg
    BFF -. approved adapter only .-> Partners
    Browser -. emergency instruction .-> Emergency
    Audit --> Java

    classDef actor fill:#E0F2FE,stroke:#0369A1,color:#0C4A6E,stroke-width:2px;
    classDef ui fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
    classDef svc fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px;
    classDef safety fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
    classDef data fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px;
    classDef ext fill:#F3F4F6,stroke:#6B7280,color:#1F2937,stroke-width:2px;
    classDef blocked fill:#FEE2E2,stroke:#DC2626,color:#7F1D1D,stroke-width:2px,stroke-dasharray:5 5;

    class Patient,Guardian,Clinician,Ops actor;
    class Browser ui;
    class BFF,Dawki,Java,Retrieval,ML,Audit svc;
    class Proxy,Policy,Reliability safety;
    class PG,Redis,DevFiles data;
    class SMTP,Gemini,Cyborg,Partners,Emergency ext;
    class ObjectStore blocked;
```

### Component ownership

| Component | Owns | Must not own |
| --- | --- | --- |
| Browser | Rendering, input state, accessibility, explicit confirmations | Trust decisions, secrets, clinical decisions, direct service/database calls |
| Next.js BFF | Identity, authorization, consent, validation, orchestration, privacy, operational policy | Unreviewed clinical generation or client-visible secrets |
| Dawki workflow | State machine, deterministic safety rules, immediate bounded action, governed retrieval | Diagnosis, prescribing, final clinical authority |
| Dawki ML | Research-only risk telemetry | Patient action, escalation downgrade, treatment decision |
| Java workflow | Appointment, review, verification, audit-domain records | Browser authentication or unrestricted patient discovery |
| Medical retrieval | Approved knowledge access | Ungoverned chat, patient-specific medication recommendation |
| PostgreSQL | Durable tenant-scoped records | Unencrypted production deployment |
| Redis | Shared ephemeral protection state | Authoritative patient record |

## 4. Frontend system design

### 4.1 Frontend container and navigation model

```mermaid
flowchart TB
    subgraph Shell[Next.js App Router frontend]
        Layout[Root layout<br/>metadata + global theme]
        Nav[Responsive navigation]
        Footer[Site footer]
        Guard[Proxy-backed protected navigation]
        Chat[Governed chat widget]
    end

    subgraph PublicPages[Public experience]
        Landing[Landing / home]
        About[About / services / articles]
        Contact[Contact / support]
        Legal[Terms / privacy policy]
        Auth[Login / signup / OTP / reset]
        ClinicianJoin[Clinician community application]
    end

    subgraph PatientPages[Authenticated patient experience]
        Dashboard[Patient dashboard]
        Fever[Dawki structured fever intake]
        Appointments[Appointments]
        Telehealth[Telehealth + own consultation history]
        Records[Private health records]
        Delegation[Caregiver / guardian delegation]
        Privacy[Consent + privacy requests + export]
    end

    subgraph ClinicalPages[Clinician / administrator experience]
        ClinicalDashboard[Operations overview]
        Queue[Clinical review queue]
        ClinicalRecords[Consented document review]
        PatientHistory[Allowlisted prototype clinical history]
        OpsPanel[Operational intelligence panel]
    end

    subgraph ClientControls[Client-side safety and usability]
        Forms[Typed forms + inline validation]
        Confirm[Explicit action confirmation]
        States[Loading / empty / error / unavailable states]
        A11y[Responsive accessible components]
        NoCache[Private response and no-store handling]
    end

    Layout --> Nav
    Layout --> Footer
    Layout --> PublicPages
    Guard --> PatientPages
    Guard --> ClinicalPages
    Chat -->|POST /api/chat| Guard
    PatientPages --> ClientControls
    ClinicalPages --> ClientControls
    Forms -->|same-origin JSON or multipart| BFFAPI[Next.js API routes]
    Confirm --> BFFAPI

    classDef public fill:#E0F2FE,stroke:#0284C7,color:#0C4A6E,stroke-width:2px;
    classDef patient fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
    classDef clinical fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px;
    classDef control fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
    classDef api fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px;

    class Landing,About,Contact,Legal,Auth,ClinicianJoin public;
    class Dashboard,Fever,Appointments,Telehealth,Records,Delegation,Privacy patient;
    class ClinicalDashboard,Queue,ClinicalRecords,PatientHistory,OpsPanel clinical;
    class Guard,Forms,Confirm,States,A11y,NoCache control;
    class BFFAPI api;
```

### 4.2 Frontend route map

| Audience | Route | Purpose | Access |
| --- | --- | --- | --- |
| Public | `/`, `/home` | Product entry and feature story | Public |
| Public | `/about`, `/services`, `/articles` | Mission and informational content | Public |
| Public | `/contact`, `/support` | Support request and navigation | Public; server validation/rate limit |
| Public | `/terms`, `/privacy-policy` | Legal and privacy notices | Public |
| Public | `/login`, `/signup`, `/forgot-password` | Account lifecycle | Public; verified session issued server-side |
| Public | `/clinician-signup` | Clinician community application | Public; no automatic privileged access |
| Patient | `/dashboard` | Private connected-care dashboard | Verified user |
| Patient | `/dawki/fever` | Structured fever workflow | Verified user + consent/pilot policy |
| Patient | `/appointments`, `/appointments-realtime` | Appointment management | Verified user or scoped delegate |
| Patient | `/telehealth` | Meeting setup and own consultation history | Verified user or scoped delegate |
| Patient | `/health-records` | Own private document upload and status | Verified owner |
| Patient | `/guardians`, `/guardian-login` | Delegation lifecycle | Verified user |
| Patient | `/privacy` | Consent, data rights, and export | Verified user |
| Clinical | `/clinician` | Operations dashboard | Clinician/admin; prototype dataset additionally allowlisted |
| Clinical | `/clinician/reviews` | Dawki review queue and overrides | Clinician/admin |
| Clinical | `/clinician/health-records` | Consented document review | Clinician/admin + active consent |

### 4.3 Frontend design rules

- Server responses, not hidden controls, determine authorization.
- Forms display field-specific validation; API errors remain authoritative.
- Appointment, consent, review, and override mutations require explicit user intent.
- Emergency guidance is visually dominant and never hidden behind chat or telehealth availability.
- Private data is not stored in `localStorage`; sessions use signed `HttpOnly` cookies.
- Patient and clinician views must render unavailable states distinctly from valid empty results.
- API responses containing private state use `Cache-Control: no-store`.
- Synthetic prototype data must never appear for ordinary patient accounts.
- Upload UI cannot claim content is interpreted by Dawki; only reviewed metadata contributes to statistics.

## 5. Backend system design

### 5.1 Service topology and internal responsibilities

```mermaid
flowchart LR
    BFF[Next.js BFF :3000]

    subgraph BFFModules[BFF domain modules]
        Identity[Auth + session]
        Consent[Consent + delegation]
        Orchestrator[Workflow orchestration]
        Privacy[Privacy rights + export]
        Integrations[FHIR + partner gateway]
        Operations[Operational intelligence]
        Documents[Health-document boundary]
        Notification[Email notification]
    end

    subgraph DomainServices[Domain microservices]
        Java[Java workflow :8081]
        Dawki[Dawki workflow :8082]
        Retrieval[Medical retrieval :8000]
        ML[Dawki ML :8083]
    end

    subgraph Persistence[Persistence and reliability]
        PG[(PostgreSQL)]
        Redis[(Redis)]
        AuditChain[(Java audit chain)]
    end

    subgraph External[Approved external boundaries]
        Mail[SMTP]
        AI[Gemini]
        Vector[CyborgDB]
        FHIR[FHIR partners]
    end

    BFF --> Identity
    BFF --> Consent
    BFF --> Orchestrator
    BFF --> Privacy
    BFF --> Integrations
    BFF --> Operations
    BFF --> Documents
    BFF --> Notification
    Identity --> PG
    Consent --> PG
    Privacy --> PG
    Operations --> PG
    Documents --> PG
    Orchestrator --> Java
    Orchestrator --> Dawki
    Orchestrator --> Retrieval
    Dawki -. shadow .-> ML
    BFF --> Redis
    Java --> AuditChain
    Java --> PG
    Notification -. minimum necessary .-> Mail
    Orchestrator -. screened non-clinical .-> AI
    Retrieval -. approved only .-> Vector
    Integrations -. activated partner only .-> FHIR

    classDef bff fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
    classDef module fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px;
    classDef service fill:#E0E7FF,stroke:#4F46E5,color:#312E81,stroke-width:2px;
    classDef data fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px;
    classDef external fill:#F3F4F6,stroke:#6B7280,color:#1F2937,stroke-width:2px;

    class BFF bff;
    class Identity,Consent,Orchestrator,Privacy,Integrations,Operations,Documents,Notification module;
    class Java,Dawki,Retrieval,ML service;
    class PG,Redis,AuditChain data;
    class Mail,AI,Vector,FHIR external;
```

### 5.2 Runtime components

| Runtime | Technology | Port | Health | Primary data/control |
| --- | --- | ---: | --- | --- |
| Zentro Web/BFF | Next.js 16, React 19, TypeScript | 3000 | `/api/health/live`, `/api/health/ready` | Identity, consent, orchestration, privacy, integrations, operations |
| Medical retrieval | FastAPI | 8000 | `/health` | Approval-gated medication knowledge |
| Java workflow | Java 17, Spring Boot | 8081 | `/actuator/health` | Appointments, reviews, telehealth verification, audit |
| Dawki workflow | FastAPI/Pydantic | 8082 | `/health` | Workflow state, deterministic fever evaluation, governed assistant |
| Dawki ML | FastAPI | 8083 | `/health` | Shadow-only structured prediction |
| PostgreSQL | PostgreSQL 16 | 5432 | `pg_isready` | Production durable records |
| Redis | Redis 7 | 6379 | `PING` | Distributed rate limits and circuits |

### 5.3 Backend domain boundaries

| Domain | System of record | Key protections |
| --- | --- | --- |
| Account and session | PostgreSQL in production | `scrypt`, OTP hash/expiry/attempts, signed cookie, session version |
| Consent | PostgreSQL in production | Append-only history, purpose/scope, withdrawal enforcement |
| Delegation | PostgreSQL in production | Invitation state, least-privilege scopes, tenant isolation, revocation |
| Dawki journey | PostgreSQL in production | State machine, idempotency hash, correlation, rule/model/protocol version |
| Appointments | Java workflow persistence | Ownership, slot collision protection, explicit confirmation |
| Clinical review | Java workflow persistence | Legal transitions, clinician role, mandatory override reason |
| Telehealth verification | Java workflow persistence | Patient scope, clinician outcome, patient-visible summary boundary |
| Health documents | PostgreSQL metadata/BYTEA prototype | Owner/tenant scope, consent, signatures, hash, audited file access |
| Operational intelligence | PostgreSQL in production | PHI-minimized events, action reason, restricted access |
| Audit | Java chained records | Metadata redaction, SHA-256 chain, signed export |
| Rate/circuit state | Redis in production | Shared counters, TTLs, fail-closed configured dependency |

### 5.4 Reliability model

```mermaid
stateDiagram-v2
    [*] --> Validate
    Validate --> Reject: invalid / unauthorized / no consent
    Validate --> IdempotencyCheck: valid mutation
    IdempotencyCheck --> Replay: same key + same hash completed
    IdempotencyCheck --> Conflict: same key + different hash
    IdempotencyCheck --> Downstream: new request
    Downstream --> Success: persisted confirmation
    Downstream --> Unavailable: timeout / open circuit / dependency failure
    Success --> Audit
    Replay --> Audit
    Reject --> [*]
    Conflict --> [*]
    Unavailable --> [*]
    Audit --> [*]
```

- Safe `GET` calls may receive one bounded retry.
- Mutations are not automatically retried; idempotency and persisted confirmation prevent duplicates.
- Three downstream failures open a circuit for a 15-second recovery window.
- Unavailable reads return `503` and must not be rendered as valid empty collections.
- Correlation IDs cross the BFF, Dawki, Java, and operational-event boundaries.

## 6. Security architecture

### 6.1 Trust boundaries and security controls

```mermaid
flowchart TB
    Internet[Untrusted internet / browser]

    subgraph T1[Trust boundary 1 — application edge]
        TLS[TLS termination + security headers]
        Session[Signed HttpOnly session verification]
        CoarseRBAC[Protected-route + coarse role gate]
        Rate[Distributed rate limiting]
    end

    subgraph T2[Trust boundary 2 — application authorization]
        Schema[Schema + size + type validation]
        Tenant[Tenant isolation]
        Ownership[Patient ownership / delegation scope]
        ConsentGate[Purpose-specific active consent]
        Pilot[Pilot mode + emergency pause]
        CSRF[SameSite cookie + same-origin mutation boundary]
    end

    subgraph T3[Trust boundary 3 — clinical safety]
        Emergency[Emergency-language precedence]
        Injection[Prompt-injection + secret-exfiltration blocking]
        ClinicalBoundary[Diagnosis / medication / dosage refusal]
        Rules[Versioned deterministic rules]
        Human[Clinician review + mandatory override provenance]
        Shadow[ML shadow-only enforcement]
    end

    subgraph T4[Trust boundary 4 — service and data plane]
        PrivateNet[Private service ports]
        Reliable[Timeout + bounded retry + circuit breaker]
        Secrets[Mounted / managed secret interface]
        Encryption[TLS in transit + encrypted storage gate]
        MinLog[PHI-safe structured logging]
        Audit[Hash-chained audit + HMAC export]
        DB[(PostgreSQL)]
        Cache[(Redis)]
    end

    subgraph T5[Trust boundary 5 — external processors]
        VendorGate[Vendor approval + permitted-use gate]
        External[SMTP / AI / retrieval / FHIR partner]
    end

    Internet --> TLS --> Session --> CoarseRBAC --> Rate
    Rate --> Schema --> Tenant --> Ownership --> ConsentGate --> Pilot --> CSRF
    CSRF --> Emergency --> Injection --> ClinicalBoundary --> Rules --> Human
    Rules -. telemetry only .-> Shadow
    Human --> PrivateNet --> Reliable --> Encryption --> DB
    Reliable --> Cache
    Secrets --> PrivateNet
    Reliable --> MinLog --> Audit
    Reliable -. explicit approval only .-> VendorGate --> External

    classDef untrusted fill:#FEE2E2,stroke:#DC2626,color:#7F1D1D,stroke-width:2px;
    classDef edge fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
    classDef app fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px;
    classDef clinical fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
    classDef data fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px;
    classDef external fill:#F3F4F6,stroke:#6B7280,color:#1F2937,stroke-width:2px;

    class Internet untrusted;
    class TLS,Session,CoarseRBAC,Rate edge;
    class Schema,Tenant,Ownership,ConsentGate,Pilot,CSRF app;
    class Emergency,Injection,ClinicalBoundary,Rules,Human,Shadow clinical;
    class PrivateNet,Reliable,Secrets,Encryption,MinLog,Audit,DB,Cache data;
    class VendorGate,External external;
```

### 6.2 Authentication sequence

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant UI as Signup/Login UI
    participant A as Auth API
    participant DB as PostgreSQL
    participant Mail as SMTP
    participant P as Route proxy

    rect rgb(224, 242, 254)
        U->>UI: Full name, country/mobile, email, password
        UI->>A: POST /api/auth/signup
        A->>A: Validate + normalize + rate limit
        A->>A: scrypt password; hash OTP
        A->>DB: Persist unverified account + expiring OTP
        A-->>Mail: Send minimum-purpose verification email
        A-->>UI: Verification required
    end
    rect rgb(204, 251, 241)
        U->>UI: Enter OTP
        UI->>A: POST /api/auth/verify-otp
        A->>DB: Check hash, expiry, attempt limit
        A->>DB: Mark verified
        A-->>UI: Signed HttpOnly session cookie
    end
    rect rgb(254, 243, 199)
        UI->>P: Request protected page/API + cookie
        P->>P: Verify HMAC, expiry, user, verification, session version
        alt valid and authorized
            P-->>UI: Continue request
        else invalid or wrong role
            P-->>UI: 401 / 403 / login redirect
        end
    end
```

### 6.3 Authorization matrix

| Resource/action | Patient | Scoped delegate | Clinician | Admin/support |
| --- | ---: | ---: | ---: | ---: |
| Own profile/session | Yes | No | Own only | Own only |
| Own consent/privacy export | Yes | No | Own only | Own only unless a separately approved admin workflow exists |
| Own appointments | Yes | With `appointments` scope | Assigned/authorized clinical view | Operational access by policy |
| Own consultation history | Yes | With `consultation_history` scope | Authorized clinical view | No broad default access |
| Fever intake | Yes | Only if a future approved delegated workflow allows it | Review only | Operational metadata only |
| Other patient directory/history | No | Only delegated minimum | Allowlisted prototype/authorized clinical context | No unrestricted default |
| Health-document upload/download | Owner | Not currently implied | Active review consent + clinician role | No unrestricted default |
| Clinical review transition/override | No | No | Yes, with reason/provenance | Admin by explicit role policy |
| Operational alerts/actions | No | No | Restricted | Restricted operations/admin |
| Partner exchange | No | No | Readiness visibility where allowed | Administrator-only mutation |
| Signed audit export | No | No | No by default | Separate export key and authorized operator |

### 6.4 Security invariants

1. No password, OTP, session token, API key, raw email credential, or report content is logged.
2. No secret is exposed through `NEXT_PUBLIC_*`.
3. Production authentication and protected workflow persistence require PostgreSQL.
4. Configured Redis failure returns unavailable rather than silently losing distributed protection.
5. Patient identifiers are derived from the verified session, not trusted from a request body.
6. Role checks are repeated in route/domain code for sensitive resources; navigation hiding is not security.
7. External AI cannot receive clinical requests or identifier-like sensitive data through the governed chat.
8. ML output cannot change deterministic routing or delay emergency action.
9. Clinician overrides preserve the original recommendation and require a reason.
10. Audit export is unavailable unless independent access and signing keys are configured.
11. Production document upload remains disabled until malware scanning/CDR and encrypted object storage exist.
12. Compliance labels are scoped statements, never blanket claims of certification or readiness.

## 7. Complete API-call architecture

### 7.1 API ingress pattern

```mermaid
flowchart LR
    UI[Browser feature]
    Route[Same-origin Next.js API route]
    Auth[Session + RBAC + ownership]
    Validate[Schema + consent + policy]
    Reliable[Timeout + circuit + idempotency]
    Domain[Domain service / repository]
    Persist[(PostgreSQL / Java store)]
    Audit[PHI-safe audit + operations event]
    Response[Typed no-store response]

    UI -->|HTTPS request| Route --> Auth --> Validate --> Reliable --> Domain --> Persist
    Domain --> Audit
    Persist --> Response --> UI

    classDef ui fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
    classDef control fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
    classDef service fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px;
    classDef data fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px;
    class UI,Response ui;
    class Auth,Validate,Reliable control;
    class Route,Domain,Audit service;
    class Persist data;
```

### 7.2 Next.js BFF API catalogue

Status labels: **Active** is implemented; **Gated** is implemented but refuses until policy/configuration is
satisfied; **Disabled** intentionally returns a safe disabled response.

#### Identity and public support

| Method | BFF endpoint | Access | Purpose | Status |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public, rate-limited | Validate account, persist hashed password and OTP, send verification | Active |
| `POST` | `/api/auth/verify-otp` | Public, rate-limited | Verify expiring OTP and establish account/session | Active |
| `POST` | `/api/auth/resend-otp` | Public, separate rate limit | Rotate and resend verification OTP | Active |
| `POST` | `/api/auth/login` | Public, rate-limited | Verify credentials and issue signed cookie | Active |
| `GET` | `/api/auth/session` | Cookie | Return minimized current-user session | Active |
| `POST` | `/api/auth/logout` | Cookie | Revoke current session cookie | Active |
| `POST` | `/api/auth/forgot-password` | Public, rate-limited | Issue non-enumerating reset flow | Active |
| `POST` | `/api/auth/reset-password` | Reset proof, rate-limited | Validate proof and rotate password/session version | Active |
| `POST` | `/api/contact` | Public, validated/rate-limited | Deliver a PHI-prohibited support request by email | Active |

#### Patient workflow and connected care

| Method | BFF endpoint | Access | Purpose | Downstream/status |
| --- | --- | --- | --- | --- |
| `POST` | `/api/chat` | Verified user | Governed platform navigation and appointment intent | Dawki assistant/Gemini and Java booking; Active with safety gates |
| `GET` | `/api/clinician/appointments` | Verified owner/delegate | List appointments | Java `/api/appointments`; Active |
| `POST` | `/api/clinician/appointments` | Verified owner/delegate | Offer or create explicitly confirmed appointment | Java `/api/appointments`; Active |
| `PATCH` | `/api/clinician/appointments` | Verified owner/delegate | Cancel an owned appointment | Java cancel endpoint; Active |
| `GET` | `/api/telehealth/history` | Verified owner/delegate | Return minimized patient-owned consultation history | Java verification records; Active |
| `GET` | `/api/consent` | Verified user | Return own purpose-scoped consent history | PostgreSQL; Active |
| `POST` | `/api/consent` | Verified user | Grant or withdraw explicit consent | PostgreSQL; Active |
| `GET` | `/api/guardians` | Verified user | List owned/invited delegations | PostgreSQL; Active |
| `POST` | `/api/guardians` | Verified user | Create least-privilege invitation | PostgreSQL; Active |
| `PATCH` | `/api/guardians` | Verified participant | Accept, decline, or revoke delegation | PostgreSQL; Active |
| `GET` | `/api/health-records` | Verified owner | List own document metadata and verified statistics | PostgreSQL/dev adapter; Active |
| `POST` | `/api/health-records` | Verified owner + consent | Upload validated PDF/JPEG/PNG up to 10 MB | Prototype active; production scanner/storage gated |
| `GET` | `/api/health-records/{id}/file` | Owner or consented reviewer | Audited attachment download | Protected store; Active/gated by authorization |
| `GET` | `/api/privacy/export` | Verified owner | Export own data with checksum | PostgreSQL; Active |
| `GET` | `/api/privacy/requests` | Verified owner | List own privacy-rights requests | PostgreSQL; Active |
| `POST` | `/api/privacy/requests` | Verified owner | Create access/correction/erasure request | PostgreSQL; Active |

#### Dawki, clinical, and operations

| Method | BFF endpoint | Access | Purpose | Downstream/status |
| --- | --- | --- | --- | --- |
| `POST` | `/api/dawki/fever` | Verified patient + consent + pilot gate | Persist/evaluate structured intake and route action | Dawki `/v1/fever/evaluate`, Java review/appointment/audit; Active prototype |
| `POST` | `/api/dawki/intake-events` | Verified patient | Record PHI-minimized intake lifecycle event | Operational event store; Active |
| `POST` | `/api/dawki/feedback` | Verified owner | Store minimized workflow satisfaction | PostgreSQL; Active |
| `GET` | `/api/dawki/reviews` | Clinician/admin | List clinical review queue | Java `/api/clinical-reviews`; Active |
| `PATCH` | `/api/dawki/reviews` | Clinician/admin | Acknowledge/resolve/override with required provenance | Java review patch; Active |
| `GET` | `/api/dawki/telehealth-verifications` | Verified scoped user | List allowed verification records | Java verification API; Active |
| `POST` | `/api/dawki/telehealth-verifications` | Verified scoped user | Request verification session | Java verification API; Active |
| `PATCH` | `/api/dawki/telehealth-verifications` | Clinician/admin | Record consultation state/outcome/summary | Java verification API; Active |
| `GET` | `/api/health-records/review` | Clinician/admin + consent | List reviewable documents | Protected store; Active |
| `PATCH` | `/api/health-records/review` | Clinician/admin + consent | Verify/reject with mandatory notes | PostgreSQL/dev adapter; Active |
| `GET` | `/api/operations` | Restricted clinician/operations | Query alerts, SLIs, and operational actions | PostgreSQL; Active |
| `PATCH` | `/api/operations` | Restricted clinician/operations | Execute bounded action with mandatory reason | Queue/service adapters; Active |
| `GET` | `/api/clinician/patients` | Clinician/admin + prototype allowlist | Minimized synthetic patient directory | Active, deliberately restricted |
| `GET` | `/api/clinician/health-history` | Clinician/admin + prototype allowlist | Authorized prototype history | Active, deliberately restricted |
| `POST` | `/api/clinician/health-history` | Clinician/admin + prototype allowlist | Record authorized prototype history update | Active, deliberately restricted |
| `GET` | `/api/clinician/dashboard/metrics` | Clinician/admin + prototype allowlist | Base operations metrics | Active prototype |
| `GET` | `/api/clinician/dashboard/metrics-enhanced` | Clinician/admin + prototype allowlist | Enhanced prototype dashboard metrics | Active prototype |
| `GET` | `/api/clinician/realtime` | Clinician/admin + prototype allowlist | Prototype real-time operational snapshot | Active prototype |
| `POST` | `/api/clinician/icu-risk-prediction` | Clinician/admin + prototype allowlist | Prototype ICU risk request | Active prototype; not patient-care approved |
| `GET` | `/api/clinician/icu-risk-prediction` | Clinician/admin + prototype allowlist | Prototype ICU model metadata/results | Active prototype |
| `GET` | `/api/clinician/outcomes` | Clinician/admin | Prototype outcomes view | Active prototype |
| `GET` | `/api/clinician/analytics` | Clinician/admin | Clinical generative analytics | **Disabled** |
| `GET/POST` | `/api/clinician/icu-management` | Clinician/admin | AI-assisted ICU management | **Disabled** |
| `GET/POST` | `/api/clinician/medication-interactions` | Clinician/admin | AI medication-interaction review | **Disabled** |
| `GET` | `/api/clinician/predictions` | Clinician/admin | Clinical generative predictions | **Disabled** |
| `GET/POST` | `/api/clinician/smart-prescriptions` | Clinician/admin | AI-generated prescriptions | **Disabled** |

#### Interoperability and service health

| Method | BFF endpoint | Access | Purpose | Status |
| --- | --- | --- | --- | --- |
| `GET` | `/api/fhir/metadata` | Route policy | FHIR R4 `CapabilityStatement` | Active boundary |
| `GET` | `/api/fhir/Patient/{id}` | Owner or `care_navigation_view` delegate | Minimized FHIR Patient | Active boundary |
| `GET` | `/api/fhir/Consent` | Verified owner | Own FHIR Consent search | Active boundary |
| `GET` | `/api/fhir/RelatedPerson` | Owner/invitee | Own/invited delegation resources | Active boundary |
| `GET` | `/api/integrations/status` | Clinician/admin | Read configured partner readiness; optional safe probe | Active readiness, vendors gated |
| `POST` | `/api/integrations/exchange` | Administrator | Exchange allowlisted bounded FHIR Bundle | Gated by approval, URL, secret, HTTPS |
| `GET` | `/api/health/live` | Infrastructure | Process liveness | Active |
| `GET` | `/api/health/ready` | Infrastructure/operator | Dependency and deployment-gate readiness | Active; may intentionally return not-ready |

### 7.3 Internal microservice API catalogue

| Service | Method and route | Caller | Contract and boundary |
| --- | --- | --- | --- |
| Dawki | `GET /health` | BFF/readiness | Service health and version state |
| Dawki | `GET /v1/workflows` | BFF/operator | Enabled/planned workflows and active ruleset |
| Dawki | `POST /v1/fever/evaluate` | BFF only | Typed deterministic fever evaluation; idempotent workflow context |
| Dawki | `POST /v1/assistant/respond` | BFF only | Governed, cited, non-clinical navigation response |
| Dawki ML | `GET /health` | Dawki/readiness | Model version, shadow status, approval state |
| Dawki ML | `POST /v1/fever-risk/predict` | Dawki only | Structured research signal; no patient action authority |
| Java | `GET /actuator/health` | BFF/readiness | Spring service health |
| Java | `GET /api/appointments` | BFF only | Scoped appointment list/availability |
| Java | `POST /api/appointments` | BFF only | Persist confirmed appointment |
| Java | `PATCH /api/appointments/{id}/cancel` | BFF only | Cancel owned appointment |
| Java | `GET /api/clinical-reviews` | BFF only | Review queue query |
| Java | `POST /api/clinical-reviews` | BFF only | Persist urgent/emergency review |
| Java | `PATCH /api/clinical-reviews/{id}` | BFF only | Legal review transition and override provenance |
| Java | `GET /api/telehealth-verifications` | BFF only | Scoped verification query |
| Java | `GET /api/telehealth-verifications/{id}` | BFF only | Single verification record |
| Java | `POST /api/telehealth-verifications` | BFF only | Create doctor-verification request |
| Java | `PATCH /api/telehealth-verifications/{id}` | BFF only | Update state/outcome/summary |
| Java | `GET /api/audit/events` | Authorized BFF/operator | Query audit records |
| Java | `POST /api/audit/events` | BFF services | Append PHI-minimized chained event |
| Java | `GET /api/audit/export` | Separate authorized operator | Signed tamper-evident export; refuses without two keys |
| Retrieval | `GET /health` | BFF/readiness | Service and integration configuration status |
| Retrieval | `GET /knowledge/medications` | Governed BFF path | Current clinician-approved medication information only |
| Retrieval | `POST /search` | None | **Disabled legacy ungoverned search** |
| Retrieval | `POST /chat` | None | **Disabled legacy ungoverned medical generation** |
| Retrieval | `POST /ingest` | None | Deprecated; ingestion uses controlled script |

### 7.4 Fever evaluation API sequence

```mermaid
sequenceDiagram
    autonumber
    actor P as Patient
    participant UI as Fever UI
    participant B as BFF /api/dawki/fever
    participant C as Consent + pilot policy
    participant D as Dawki :8082
    participant M as ML :8083
    participant J as Java :8081
    participant DB as PostgreSQL

    rect rgb(224, 242, 254)
        P->>UI: Complete Fahrenheit-first structured intake
        P->>UI: Grant care-navigation consent
        UI->>B: POST intake + idempotency/correlation context
        B->>C: Verify session, owner, tenant, consent, pilot mode
        C-->>B: Allowed
        B->>DB: Reserve request hash/idempotency key
    end
    rect rgb(204, 251, 241)
        B->>D: POST /v1/fever/evaluate
        D->>D: Validate + apply versioned deterministic rules
        D-->>M: Shadow prediction request
        M-->>D: Research telemetry only
        D-->>B: Risk band + bounded action + versions
    end
    rect rgb(254, 243, 199)
        alt routine
            B->>J: Load/offer appointment availability
        else urgent
            B->>J: POST clinical review
        else emergency
            B-->>UI: Return emergency instructions immediately
            B->>J: POST highest-priority clinical review
        end
        B->>DB: Persist journey response and operational event
        B->>J: Append audit event
        B-->>UI: Typed action; no-store
    end
```

### 7.5 Chat-to-appointment sequence

```mermaid
sequenceDiagram
    autonumber
    actor P as Signed-in patient
    participant UI as Chat widget
    participant B as BFF /api/chat
    participant S as Safety screening
    participant D as Dawki assistant
    participant J as Java scheduling
    participant A as Audit / operations

    P->>UI: "Book an appointment with a doctor"
    UI->>B: POST message
    B->>S: Emergency, injection, sensitive-data, clinical boundary
    alt unsafe or emergency
        S-->>B: Refuse or emergency action
        B-->>UI: Safe bounded response
    else appointment intent
        S-->>B: Permitted intent
        B->>J: GET live availability for session patient
        J-->>B: Available slots
        B-->>UI: Offer dates/times; require explicit selection
        P->>UI: Confirm selected slot
        UI->>B: POST confirmation + slot identity
        B->>J: POST appointment
        J-->>B: Persisted booking or collision refusal
        B->>A: PHI-minimized audit/operational event
        B-->>UI: Confirmed appointment date/time
    else navigation question
        B->>D: POST governed assistant request
        D-->>B: Validated answer + citations/provenance
        B-->>UI: Bounded response
    end
```

### 7.6 Health-document review sequence

```mermaid
sequenceDiagram
    autonumber
    actor P as Patient
    participant UI as Health records UI
    participant B as BFF health-record API
    participant V as File validation boundary
    participant DB as Protected document store
    actor C as Clinician
    participant R as Review API
    participant A as Audit

    P->>UI: Select category/date/file and consent
    UI->>B: POST multipart upload
    B->>B: Verify owner, tenant, active consent, limits
    B->>V: MIME allowlist + size + byte signature + normalized name
    V-->>B: Validated metadata + SHA-256
    B->>DB: Reject duplicate or persist owner-scoped record
    B->>A: Record metadata-only event
    B-->>UI: Uploaded / pending review
    C->>R: GET consented review queue
    R->>DB: Query only active-consent reviewable records
    DB-->>R: Minimum review metadata
    C->>R: PATCH verify/reject + mandatory notes
    R->>DB: Persist reviewer decision
    R->>A: Audit reviewer and outcome
    R-->>UI: Verified status/statistics on next owner read
```

### 7.7 Operational observe-and-act loop

```mermaid
flowchart LR
    Events[PHI-minimized workflow and service events]
    Correlate[Correlation + journey state]
    Detect[Detectors<br/>failure / abandonment / SLA / audit gap]
    SLI[SLI calculation]
    Alert[Restricted alert]
    Decision{Authorized action?}
    Retry[Safe retry queue]
    Support[Support queue]
    Clinical[Clinical review queue]
    Ops[Operations alert]
    Reason[Mandatory operator reason]
    Audit[Audit result]

    Events --> Correlate --> Detect
    Detect --> SLI
    Detect --> Alert --> Decision
    Decision --> Retry
    Decision --> Support
    Decision --> Clinical
    Decision --> Ops
    Retry --> Reason --> Audit
    Support --> Reason
    Clinical --> Reason
    Ops --> Reason

    classDef event fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px;
    classDef intelligence fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
    classDef control fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
    classDef action fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px;
    class Events event;
    class Correlate,Detect,SLI intelligence;
    class Alert,Decision,Reason,Audit control;
    class Retry,Support,Clinical,Ops action;
```

## 8. Data architecture

### 8.1 Logical data model

```mermaid
erDiagram
    TENANT ||--o{ USER : contains
    USER ||--o{ SESSION_VERSION : revokes
    USER ||--o{ CONSENT_EVENT : grants_or_withdraws
    USER ||--o{ DELEGATION : owns_or_accepts
    USER ||--o{ DAWKI_JOURNEY : initiates
    DAWKI_JOURNEY ||--o{ IDEMPOTENCY_RECORD : protects
    DAWKI_JOURNEY ||--o{ OPERATIONAL_EVENT : emits
    DAWKI_JOURNEY ||--o| CLINICAL_REVIEW : escalates_to
    USER ||--o{ APPOINTMENT : owns
    APPOINTMENT ||--o| TELEHEALTH_VERIFICATION : may_create
    USER ||--o{ HEALTH_DOCUMENT : uploads
    HEALTH_DOCUMENT ||--o| DOCUMENT_REVIEW : receives
    CONSENT_EVENT ||--o{ HEALTH_DOCUMENT : authorizes
    OPERATIONAL_EVENT ||--o{ OPERATIONAL_ACTION : triggers
    USER ||--o{ PRIVACY_REQUEST : submits
    TENANT ||--o{ AUDIT_EVENT : scopes
```

### 8.2 Data classification

| Class | Examples | Storage/handling |
| --- | --- | --- |
| Public | Product pages, capability statement | Cacheable only where no user context exists |
| Internal | Service health, model version, ruleset identifier | Restricted operational access where detailed |
| Personal data | Name, email, mobile, account metadata | Tenant-scoped, encrypted storage, purpose-limited |
| PHI/health data | Symptoms, report files, clinician notes, consultation summary | Minimum necessary, consent/ownership, no-store, audited access |
| Credentials/secrets | Password hashes, OTP hashes, session/API/signing keys | One-way hashing or managed secret storage; never logs/client |
| Audit/security metadata | Actor ID, action, correlation, result, version | PHI-minimized, append-oriented, chained/signed export |
| Research telemetry | De-identified/structured ML features and predictions | Shadow-only, model/version provenance, no care authority |

### 8.3 Retention and deletion principle

Retention is record-class and purpose specific. Application deletion must account for legal/audit holds,
withdrawn consent, storage replicas, backups, partner processors, and cryptographic evidence. A privacy
request is a tracked workflow—not an unaudited direct database deletion. Production schedules, accountable
owners, backup expiry, and restore/deletion evidence must be approved before real-patient deployment.

## 9. Deployment architecture

### 9.1 Current local topology

```mermaid
flowchart TB
    Dev[Developer workstation]

    subgraph Podman[Podman Compose]
        Web[Next.js :3000]
        Retrieval[Governed retrieval :8000]
        Java[Java workflow :8081]
        Dawki[Dawki workflow :8082]
        ML[ML :8083]
        PG[(PostgreSQL :5432)]
        Redis[(Redis :6379)]
        Migrate[One-shot migrations]
    end

    Dev --> Web
    Web --> Retrieval
    Web --> Java
    Web --> Dawki
    Web --> PG
    Web --> Redis
    Dawki --> ML
    PG --> Migrate
    Migrate -. completion gate .-> Java
    Migrate -. completion gate .-> Web

    classDef host fill:#E0F2FE,stroke:#0369A1,color:#0C4A6E,stroke-width:2px;
    classDef service fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px;
    classDef container fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
    classDef data fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px;
    class Dev host;
    class Web,Retrieval,Java,Dawki,ML,Migrate container;
    class PG,Redis data;
```

The complete local runtime is health-gated in `compose.dawki.yml`. It is a validation topology: local
plain-HTTP service traffic is allowed only through the explicit local-container flag, while production
continues to require HTTPS/TLS, managed secrets, and declared at-rest encryption. Local file persistence
is a standalone-development adapter and fails closed in production.

### 9.2 Target production topology — required, not implemented evidence

```mermaid
flowchart TB
    Users[Users]
    Edge[Managed DNS / WAF / TLS / rate controls]
    WebPool[Stateless BFF replicas]
    ServiceMesh[Private authenticated service network]
    Services[Java + Dawki + retrieval + shadow ML]
    PG[(Managed encrypted PostgreSQL<br/>HA + PITR)]
    Redis[(Managed encrypted Redis)]
    Objects[(Encrypted object storage<br/>malware scan / CDR)]
    Secrets[Managed secrets + rotation]
    Logs[Central PHI-safe logs / metrics / traces]
    WORM[Write-once signed audit exports]
    Partners[Approved external processors]

    Users --> Edge --> WebPool --> ServiceMesh --> Services
    WebPool --> PG
    WebPool --> Redis
    WebPool --> Objects
    Secrets --> WebPool
    Secrets --> Services
    WebPool --> Logs
    Services --> Logs
    Services --> WORM
    WebPool -. allowlisted egress .-> Partners

    classDef user fill:#E0F2FE,stroke:#0369A1,color:#0C4A6E,stroke-width:2px;
    classDef security fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
    classDef service fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A,stroke-width:2px;
    classDef data fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95,stroke-width:2px;
    classDef external fill:#F3F4F6,stroke:#6B7280,color:#1F2937,stroke-width:2px;
    class Users user;
    class Edge,Secrets security;
    class WebPool,ServiceMesh,Services service;
    class PG,Redis,Objects,Logs,WORM data;
    class Partners external;
```

This target requires infrastructure evidence, network policy, service identity, managed-key ownership,
backup/restore exercises, monitoring/on-call coverage, vendor agreements, security testing, and clinical
approval. The diagram is a target design, not proof that those controls are deployed.

## 10. Observability, audit, and incident design

### Signals

- **Liveness:** process can answer.
- **Readiness:** mandatory persistence, reliability state, services, deployment mode, and approval gates.
- **Metrics/SLIs:** availability, latency, booking completion, escalation, review coverage, audit coverage,
  intake abandonment, follow-up, and satisfaction.
- **Logs:** named event, service, correlation ID, attempt, duration, error class; no request body or PHI.
- **Audit:** actor, tenant, action, object pseudonymous ID, result, versions, correlation, override provenance.
- **Traces:** W3C-compatible correlation propagation without protected payloads.

### Incident sequence

```mermaid
flowchart LR
    Detect[Alert / report / anomaly]
    Triage[Severity + affected tenant/data/workflow]
    Contain[Pause workflow / revoke session or secret / isolate service]
    Preserve[Preserve audit and forensic evidence]
    Recover[Restore verified service and data]
    Notify[Contractual / legal / user notification decision]
    Review[Root cause + control improvement]

    Detect --> Triage --> Contain --> Preserve --> Recover --> Notify --> Review

    classDef detect fill:#FEE2E2,stroke:#DC2626,color:#7F1D1D,stroke-width:2px;
    classDef control fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
    classDef recover fill:#CCFBF1,stroke:#0F766E,color:#134E4A,stroke-width:2px;
    class Detect detect;
    class Triage,Contain,Preserve,Notify control;
    class Recover,Review recover;
```

Named contacts, notification decisions, achieved RPO/RTO, backup restoration, and real incident exercises
remain external operational evidence requirements.

## 11. Architecture decisions and trade-offs

| Decision | Reason | Trade-off / follow-up |
| --- | --- | --- |
| Next.js BFF as sole browser ingress | Centralizes identity, policy, secrets, and response shaping | BFF becomes critical path; scale and observe it independently |
| Deterministic rules authoritative | Explainable and bounded safety behavior | Requires clinical ownership, formal review, and careful versioning |
| ML shadow-only | Permits evaluation without patient-care authority | Cannot claim clinical value; pediatric and external validation gaps remain |
| Java owns transactional workflow records | Existing scheduling/review/audit domain and typed state transitions | Must finish production PostgreSQL and tenant propagation validation |
| PostgreSQL production system of record | Transactions, constraints, auditable migrations | HA, encryption, backup, restore, and retention are deployment responsibilities |
| Redis for distributed protection | Consistent multi-instance rate/circuit behavior | Configured failure must be visible and fail closed |
| FHIR R4 boundary, not universal model | Small explicit interoperability surface | Every vendor needs profile mapping and contract tests |
| External AI behind governed server path | Prevents key exposure and unsafe direct prompting | Vendor approval and permitted data use remain gates |
| No automatic mutation retries | Avoids duplicate bookings/reviews | Requires idempotency and honest retry UX |
| Health uploads blocked in production today | Scanner/object-storage controls are absent | Add approved scan/CDR, encrypted store, lifecycle, recovery evidence |

## 12. Current NO-GO items

The following prevent a real-patient or production claim:

- no appointed clinical safety owner or final clinician approval of every fever rule/message/escalation;
- no external or target-population validation and inadequate pediatric shadow-model recall;
- no prospective silent evaluation, fairness remediation, regulatory decision, or clinical sign-off;
- no completed managed production infrastructure, service identity, network isolation, or key-rotation evidence;
- no completed backup/restore and disaster-recovery exercise with achieved RPO/RTO;
- no production malware scanning/CDR and approved encrypted object storage for health documents;
- no selected pilot clinic, population, jurisdiction, escalation SLA, and named on-call owners;
- no approved contracts and permitted-use review for live AI, messaging, storage, EHR, lab, or telehealth vendors;
- no completed penetration test and resolved high-risk findings; and
- no blanket HIPAA, DPDP, ABDM, security, clinical, or production-readiness attestation.

## 13. Verification and change governance

Any architecture-affecting change should update this document and include proportionate evidence:

1. Update the appropriate diagram and API table.
2. Update data classification and trust boundaries if information flow changes.
3. Add negative authorization, consent, tenant-isolation, and failure-path tests.
4. Add contract tests for service or partner interface changes.
5. Record rule, protocol, model, knowledge, and schema versions where relevant.
6. Run TypeScript, lint, service tests, security smoke, contract smoke, optimized build, and claim scan.
7. Require security review for new ingress, egress, credential, file, or privileged-role paths.
8. Require clinical review for any content or behavior that may influence patient action.
9. Require privacy/vendor review before a new processor receives personal or health data.
10. Preserve rollback steps and immutable approval evidence before activation.

## 14. Sources of truth

- Product, setup, safety status: [`../README.md`](../README.md)
- Delivery status and blockers: [`../DAWKI_TODO.md`](../DAWKI_TODO.md)
- Service catalogue: [`../BACKEND_SERVICES.md`](../BACKEND_SERVICES.md)
- Authentication: [`../docs/DAWKI_AUTH.md`](../docs/DAWKI_AUTH.md)
- Reliability: [`../docs/DAWKI_RELIABILITY.md`](../docs/DAWKI_RELIABILITY.md)
- Data and audit: [`../docs/operations/DATA_AUDIT_FOUNDATION.md`](../docs/operations/DATA_AUDIT_FOUNDATION.md)
- Connected-care boundary: [`../docs/integrations/CONNECTED_CARE.md`](../docs/integrations/CONNECTED_CARE.md)
- Health documents: [`../docs/HEALTH_DOCUMENT_WORKFLOW.md`](../docs/HEALTH_DOCUMENT_WORKFLOW.md)
- Clinical governance: [`../clinical-governance/README.md`](../clinical-governance/README.md)
- Privacy and compliance controls: [`../docs/privacy/`](../docs/privacy/) and [`../docs/compliance/`](../docs/compliance/)

---

**Architecture ownership note:** This document describes repository architecture and intended control
boundaries. Accountable clinical, security, privacy, legal, infrastructure, and operations owners must
approve their respective release evidence before the system processes real patient data.
