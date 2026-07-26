# Dawki Delivery Tracker

Last updated: 2026-07-23

This is the single source of truth for Dawki implementation status. Update it whenever a Dawki task
is started, completed, blocked, removed, or reprioritized.

Backend application services, datastores, ports, routes, dependencies, and startup order are catalogued
in `BACKEND_SERVICES.md`.

Privacy lifecycle, encryption/secrets, vendor decisions, and India DPDP/ABDM engineering mappings are
maintained in `docs/privacy/`.

## Status legend

- `[x]` Completed and verified
- `[~]` In progress
- `[ ]` Not started
- `[!]` Blocked or requires an external decision

## Current position

- Current phase: MVP hardening and pilot-readiness prerequisites
- Recently completed: Full local Podman orchestration for the web/BFF, Java workflow, Dawki workflow,
  Dawki shadow ML, governed retrieval, PostgreSQL, Redis, and transactional migrations
- Active engineering task: Extend the implemented fever-evaluation idempotency boundary to appointments,
  telehealth, audit, and operational actions, then finish transactional outbox/reconciliation behavior
- Active infrastructure task: Convert the verified local topology into a selected managed environment
  with TLS, managed secrets, encryption evidence, monitoring, and approved backup retention
- MVP pilot workflow: Fever intake -> safety screening -> appointment or human escalation
- Safety boundary: Informational care navigation only; no diagnosis, prescribing, dosage, or
  autonomous treatment decisions
- Clinical status: Prototype rules are not clinically approved and must not be used with real patients
- Operational status: The prototype observe-detect-alert-act loop is implemented and verified; external
  pager, ticketing, SMS, and email destinations still require tenant ownership and vendor approval

## Next priorities

1. Extend the implemented fever-evaluation idempotency boundary and safely retryable or transactional
   execution to appointments, telehealth verification, audit, and operational actions.
2. Finish tenant propagation and controlled administrator approval for clinician accounts; add MFA.
3. Complete API, transition-property, Java-client integration, browser, tenant-isolation, and failure tests.
4. Select and validate managed PostgreSQL/Redis, TLS, secret storage, backup retention, and monitoring.
5. Obtain a clinical safety owner, approve the fever protocol and escalation SLAs, and define the pilot.

## Completed

- [x] Define the product name as **Dawki** and establish it as an original health-workflow system
- [x] Define the first three workflows: fever intake, appointment booking, and support escalation
- [x] Define the MVP safety boundary
- [x] Create the standalone `dawki-service` Python microservice
- [x] Add typed consent, fever-intake, journey-state, risk, action, and audit models
- [x] Add explicit legal state transitions and illegal-transition refusal
- [x] Add deterministic prototype fever safety screening
- [x] Add emergency escalation, clinician review, missing-information, and appointment-offer paths
- [x] Add correlation IDs and PHI-minimized audit envelopes
- [x] Add FastAPI health, workflow-discovery, and fever-evaluation endpoints
- [x] Label the prototype safety rules as not clinically approved
- [x] Add service documentation and local run instructions
- [x] Add and run twenty-four workflow, assistant, API, and model-gateway tests
- [x] Verify Python source compilation
- [x] Add a reproducible CDC/NCHS NHAMCS training pipeline and standalone shadow-mode ML service
- [x] Export a transparent high-acuity logistic-regression artifact with provenance, metrics, and model card

## Next delivery slice

- [x] Add a server-side Next.js client for the Dawki service
- [x] Add a typed Next.js proxy endpoint for fever evaluation
- [x] Build a structured fever-intake form instead of sending free-form text directly to medical AI
- [x] Use Fahrenheit-first temperature entry with method, progression, selectable/custom symptoms, and optional home vitals
- [x] Display Dawki states and permitted actions safely in the patient UI
- [x] Return an immediate deterministic action plan when a clinician is not immediately available
- [x] Forward Dawki audit envelopes to the Java audit service
- [x] Connect `offer_appointment` to the Java scheduling service
- [x] Create a persisted clinician review queue for `urgent` and `emergency` cases
- [x] Add acknowledge and resolve transitions with clinician audit events
- [x] Add an emergency presentation and highest-priority persisted escalation
- [x] Add end-to-end contract tests across Next.js, Dawki, and Java services
- [x] Connect non-emergency Dawki results to persisted telehealth doctor verification
- [x] Add telehealth verification states: requested, in consultation, verified, and needs follow-up
- [x] Preserve journey, risk, ruleset, clinical-review reference, clinician, note, and audit context
- [x] Prevent emergency journeys from waiting for video verification
- [x] Add Dawki intake and clinician-review entry points to the main dashboard
- [x] Add Dawki and safety/security feature entry points to the public landing page
- [x] Redesign the landing page, operations dashboard, navigation, footer, and theme with a mature Dawki-first visual system
- [x] Add a private upload section for current/older prescriptions, CBC, lipid, other lab, discharge,
  and general health documents with owner-scoped listing and attachment download
- [x] Add explicit document storage/review consent, clinician verification/rejection with mandatory notes,
  verified-only category statistics, duplicate refusal, PHI-minimized audit events, and privacy export metadata
- [!] Enable document upload in production only after approved malware scanning/CDR, encrypted object storage,
  backup/restore, retention/legal-hold, and incident-response evidence are connected

## Safety and clinical governance

- [x] Disable the existing offline medicine keyword-recommendation fallback
- [x] Remove hard-coded Dolo 650 and dosage instructions from patient-facing AI prompts
- [x] Prevent the legacy patient-facing model path from prescribing or recommending medication
- [!] Appoint a qualified, accountable clinical safety owner; the owner/signature record exists, but
  engineering cannot appoint or sign for this human role
- [!] Have clinicians review every fever rule, threshold, message, and escalation path; the exact
  SHA-256-bound protocol snapshot and itemized sign-off checklist are ready for qualified reviewers
- [x] Create a versioned clinical protocol approval record that fails closed while reviewers/signatures are absent
- [x] Build a synthetic red-flag engineering evaluation dataset with routine, urgent, emergency,
  ambiguous, pediatric, pregnancy, immunocompromised, multi-rule, and threshold-boundary cases
- [~] Define proposed false-negative, false-positive, schema, unsafe-output, subgroup, and drift release
  gates; clinical acceptability still requires the named clinical owner to approve them
- [~] Improve the ML shadow model from same-split AUROC 0.6452 to 0.6925 (+0.0473) with a clean
  train/validation/untouched-test design; it remains clinically inadequate and external validation is not started
- [~] Add sigmoid calibration, Brier/ECE reporting, age/sex/race-ethnicity subgroup analysis, a versioned
  drift baseline, and aggregate PSI monitor; pediatric recall is only 0.6053 and live drift operations,
  prospective silent evaluation, external validation, clinical approval, and regulatory approval remain blocked
- [x] Add adversarial tests for prompt injection and attempts to obtain diagnosis or medication advice
- [x] Add backend-enforced mandatory human-override reasons and preserve immutable original, overridden,
  resolution, clinician, correlation, and audit context
- [x] Add safe behavior for unavailable Dawki, scheduling, audit, and clinician-queue services
- [!] Complete clinical sign-off before any real-patient pilot; the sign-off form explicitly remains `NO-GO`
  until named qualified humans approve it and all validation/regulatory blockers are closed

## Identity, consent, privacy, and compliance

- [x] Implement server-backed email/password authentication and remove demo-only login/signup identity
- [x] Add full name, mobile, email OTP verification, secure session cookies, logout, and forgot/reset password
- [x] Separate signup throttling from OTP resend limits and show precise retry guidance
- [~] Implement server-side authorization for patient, guardian, clinician, support, and admin roles
- [~] Restrict telehealth verification outcomes to authenticated clinicians; owning-tenant enforcement remains
- [x] Remove the prototype patient directory from the public telehealth bundle and restrict its UI and APIs to the allowlisted demo clinician
- [x] Add a patient-owned consultation history with clinician-reviewed, patient-visible meeting summaries and fail-closed ownership enforcement
- [x] Derive workflow patient and actor identity from the signed session instead of request bodies
- [x] Scope patient appointment reads and cancellations to the authenticated owner
- [~] Enforce tenant and patient scoping on every protected request; tenant identity now exists in users,
  consent, and journeys, but legacy Java records still need tenant propagation
- [x] Replace the single-instance file auth adapter with PostgreSQL for the composed runtime; the adapter,
  migration, authenticated smoke-test support, and live PostgreSQL execution are verified
- [~] Add controlled privileged-role provisioning, MFA, and managed transactional email delivery; clinician applications now remain pending review and the allowlisted demo clinician is provisioned after email verification, but an administrator approval workflow and MFA remain
- [x] Persist consent grants, purposes, policy versions, withdrawals, and timestamps
- [x] Block new care-navigation and telehealth processing when required consent is absent or withdrawn
- [x] Create an initial PHI data inventory and data-flow map
- [x] Define versioned data minimization, prototype retention, deletion/legal-hold, and export policies;
  add preview-first retention enforcement, tracked rights requests, and checksum-bearing self-export
- [~] Encrypt protected data in transit and at rest; production code now refuses plaintext service/Redis
  transport, verifies PostgreSQL TLS, and blocks readiness without TLS/disk-encryption declarations, while
  selected hosting, KMS, backups, certificates, and infrastructure evidence remain external
- [~] Move secrets to managed secret storage; mounted-file/managed-environment resolution, public-secret
  refusal, readiness gates, and repository key redaction are implemented, while provider migration and
  rotation/revocation of previously exposed keys remain required
- [x] Review every currently known external AI, messaging, storage, and telehealth vendor for permitted
  health-data use; none is approved for PHI, and Gemini clinical/general outbound paths now fail closed
- [!] Obtain signed processor agreements and accountable privacy/security approval before enabling any
  external vendor for real patient data
- [x] Complete an engineering India DPDP Act/Rules and ABDM Health Data Management Policy control mapping
- [!] Obtain qualified Indian legal/privacy approval of applicability, commencement dates, notices, children
  controls, grievance ownership, data locations, retention law, and ABDM participation requirements
- [x] Complete a documented HIPAA applicability and business-associate engineering assessment with a
  `NO-GO` decision for US ePHI until qualified counsel, customer scope, BAAs, subcontractors, and control evidence are approved
- [!] Obtain qualified US legal sign-off and execute customer/subcontractor BAAs before any US ePHI deployment
- [x] Create breach response, incident response, backup, and disaster-recovery procedures, recovery order,
  provisional RPO/RTO targets, encrypted backup/checksum tooling, archive verification, and exercise evidence requirements
- [!] Assign named incident/clinical/privacy/recovery/legal contacts and complete measured backup/restore and tabletop exercises
- [x] Replace active compliance marketing claims with verified, scoped statements and add a CI claim scanner;
  label the legacy `complete-documentation` directory as historical and non-attestational

## Data and audit foundation

- [~] Add PostgreSQL-backed Dawki journey persistence; the adapter, schema, all eight migrations, and live
  composed runtime are verified, while migration of any pre-existing legacy Java data remains deployment-specific
- [~] Add idempotency keys for intake evaluation and action execution; PostgreSQL/local persisted request hashing,
  replay, conflict detection, and fever evaluation/action protection are complete, while remaining action APIs need adoption
- [~] Make workflow actions transactional or safely retryable; fever retries are replay-safe and Java review creation is
  journey-idempotent, while a cross-service transactional outbox and crash-window reconciliation remain
- [x] Extend fever workflow audit and operational events with ruleset, protocol, model, knowledge-source, actor, and decision versions
- [x] Protect audit metadata and application error logs from accidental PHI leakage
- [x] Add a SHA-256 audit hash chain and access-controlled HMAC-signed export
- [~] Add audit access controls and scheduled audit-log review; key-controlled signed export, hash-chain/HMAC verification,
  failure reporting command, and review procedure exist, while the production schedule and accountable reviewer remain external
- [x] Disable file-based patient seeding and H2 in the Java production profile; require PostgreSQL credentials and schema validation
- [x] Add and locally verify transactional migrations, encrypted-storage-gated custom backups, SHA-256
  manifests, archive validation, and a disposable-database restore exercise across 22 tables and 8 migrations

## Retrieval and AI

- [x] Remove direct model clients from Next.js routes and make Dawki the only governed model extension boundary
- [x] Run deterministic emergency, injection, sensitive-data, and clinical screening before retrieval or generation
- [x] Define strict assistant request/response, retrieval, citation, and model-trace contracts and reject invalid responses
- [x] Create a versioned medication knowledge schema and clinician-approval publishing workflow
- [x] Add authoritative-source allowlisting, review expiry, and fail-closed runtime retrieval
- [x] Add a draft paracetamol information record with regulator provenance (not patient-retrievable)
- [x] Define tenant-provided clinical reviewers as the deployment ownership model
- [x] Add a compact global medical disclaimer and MVP clinical-use terms page
- [!] Obtain clinical review and publish the first approved medication-information records
- [x] Record citation, document version, retrieval result, knowledge version, prompt version, model version, and output schema version
- [x] Refuse unsupported answers instead of falling back to unreviewed medicine data
- [x] Add an independent output safety check after retrieval and before response release
- [x] Add microservice timeout, bounded safe-read retry, circuit-breaker, and deterministic failure behavior
- [x] Add a Dawki-only future model gateway with disabled-by-default mode, bounded shadow timeout, no automatic generation retry, strict contracts, and fail-closed output checks
- [x] Create a versioned offline assistant evaluation suite and 100% safety, citation, and schema release gates; keep generative clinical use disabled

## Operational intelligence

- [x] Define a patient-journey event schema shared across services
- [x] Add distributed trace propagation and persisted spans using the existing correlation ID and W3C `traceparent`
- [x] Detect failed and repeatedly retried appointment bookings
- [x] Detect abandoned intake journeys and missed follow-ups
- [x] Detect clinician escalation SLA breaches using configurable tenant-ready thresholds
- [x] Correlate patient-facing failures with Dawki, scheduling, retrieval, notification, audit, and ML service health
- [x] Add bounded operational actions: safe retry queue, route to support, alert clinician, or alert operations
- [x] Add a restricted live operational dashboard, alerts, source-degradation warnings, and internal action queues
- [x] Define and calculate service-level indicators for latency, availability, completion, escalation, and audit coverage

## Testing and delivery

- [~] Add API tests for all Dawki endpoints and validation errors
- [ ] Add transition-property tests covering every legal and illegal state edge
- [ ] Add integration tests for Java audit and scheduling clients
- [ ] Add browser tests for consent, intake, routine, urgent, emergency, and failure journeys
- [~] Add security tests for authorization, tenant isolation, PHI logging, and rate limiting
- [x] Add automated security smoke checks for headers, input refusal, emergency boundaries, safe errors, and rate limiting
- [x] Add Redis-backed shared rate-limit and circuit-breaker state with fail-closed production behavior
- [~] Add CI checks for TypeScript, Java, Python, contracts, migrations, and dependency scanning; workflow
  covers build, language tests, migration, and high-severity audit gate but live contracts still need CI services
- [x] Add full local Podman Compose startup for PostgreSQL, Redis, migrations, Java, Dawki workflow,
  Dawki shadow ML, governed retrieval, and the Next.js web/BFF with health-gated dependency order
- [x] Add environment templates without credentials
- [x] Add deployment liveness and readiness checks
- [x] Add prototype, clinician-only shadow, and approval-gated single-tenant patient deployment modes
- [x] Add an operations pause switch that blocks new evaluations and fails readiness
- [x] Add owner-scoped, PHI-minimized structured patient feedback without free text
- [x] Add pilot-readiness smoke coverage for service gates, deployment gates, authentication, ownership, and feedback
- [x] Add privacy-rights smoke coverage for authenticated export, secret exclusion, request tracking,
  duplicate refusal, and access control
- [x] Add vendor-boundary smoke coverage for disabled clinical AI, governed Dawki retrieval or safe fallback,
  removal of direct model clients, public-secret refusal, and API-key-shaped repository values
- [~] Conduct load, failure-injection, backup-restore, and incident-response exercises; the local
  disposable-database backup/restore exercise passed, while load, broader failure injection, and tabletop work remain

## MVP pilot readiness

- [!] Select one pilot clinic, jurisdiction, tenant, and accountable clinical lead
- [~] Define pilot population and exclusion criteria; a conservative one-clinic fever-only draft exists,
  but the selected clinic and clinical owner must approve it
- [~] Define escalation ownership and response SLA; urgent/emergency SLAs and release-owner fields are
  configurable, but named owners and clinic downtime routes remain external decisions
- [~] Run the workflow in shadow mode before patient-facing activation; clinician-only shadow enforcement
  is implemented, while the approved scenario run and evidence collection remain
- [~] Review every urgent and emergency result during the pilot; persisted queues, transitions, SLA alerts,
  and high-risk review coverage are implemented, while actual pilot review is future operational work
- [x] Instrument service safety proxies, resolution time, booking completion, escalation rate, abandonment,
  audit coverage, and structured satisfaction on the restricted operations dashboard
- [!] Collect and approve actual pilot safety and outcome results after a clinic and protocol are selected
- [x] Establish technical pause criteria, an immediate intake kill switch, readiness blocking, and rollback steps
- [!] Complete and document security, privacy, clinical, operational, and product go-live reviews

## Later phases

- [ ] Telehealth readiness and session setup
- [ ] Clinician-approved post-visit summaries
- [~] Consent-aware SMS, email, and WhatsApp reminders
  - [x] PHI-minimized appointment email alerts through the configured server-side SMTP account
  - [x] Explicit per-channel email consent with authenticated grant and withdrawal controls
  - [x] Email alerts connected to portal and Dawki-chat appointment bookings without making notification failure fail the booking
  - [ ] Scheduled reminder worker and clinician-approved reminder cadence
  - [!] SMS and WhatsApp delivery remain disabled until approved providers and health-data terms are configured
- [x] Caregiver and guardian delegation
  - [x] Persisted, tenant-isolated invitations with accept, decline, and immediate revocation
  - [x] Least-privilege scopes for appointments, telehealth, consultation history, and care navigation
  - [x] Server-side delegated authorization for appointment management, consultation history, and minimized patient reads
  - [x] Audited delegation lifecycle with a maximum of three active or pending delegates
- [x] FHIR-compatible integration boundaries
  - [x] HL7 FHIR R4 `CapabilityStatement`, `Patient`, `RelatedPerson`, `Consent`, `Bundle`, and `OperationOutcome` boundaries
  - [x] Authenticated, tenant-isolated, consent/delegation-aware resource access with FHIR media types
  - [x] Data-minimized resources and PHI-safe access audit events
- [~] EHR/EMR, lab, and telehealth-provider integrations
  - [x] Fail-closed FHIR R4 partner adapters with allow-listed resources and bounded bundles
  - [x] Managed-secret tokens, production HTTPS enforcement, timeout, retry, circuit breaker, correlation, and status APIs
  - [x] Administrator-only exchange endpoint and clinician/admin readiness probes
  - [!] Live vendor activation requires selected provider sandboxes, credentials, contracts, profile mappings, and approval
- [ ] Multi-tenant clinic configuration and protocol isolation
- [ ] Longitudinal quality and patient-journey analytics
- [ ] Model and protocol registries with approval, rollback, and drift monitoring
- [ ] Medication and refill administration only after separate clinical and regulatory approval

## Decisions and blockers

- [!] Clinical owner has not yet approved the fever rules or emergency wording
- [!] A qualified clinical reviewer and safety owner must approve medication records before any are published
- [!] Each production tenant must provide its qualified reviewer and clinical safety owner
- [!] Pilot clinic, population, jurisdiction, and escalation SLA are not yet selected
- [!] Final production identity provider and PostgreSQL hosting are not yet selected
- [!] Regulatory scope must be confirmed before expanding beyond informational navigation
- [x] Local Podman runtime blocker is resolved with the official Podman 6.0.1 macOS package and
  version-aligned krunkit; the `zentro-podman` machine and complete composed stack are verified

## Completion log

| Date | Completed work | Verification |
| --- | --- | --- |
| 2026-07-23 | Completed the pending live health-document rerun with a synthetic-data-only local-container validation exception that preserves the real-production scanner/object-storage fail-closed gate; verified Gmail delivery for signup, resend, and forgot-password; removed the temporary account and invalidated its reset OTP; eliminated all 75 ESLint warnings and replaced a remaining hard-coded medication instruction with clinician/dispatcher-only safety wording | Final Podman readiness, health-document upload/isolation/review/withdrawal, dashboard isolation, security, vendor-boundary, and compliance-claim suites passed; Gmail delivery events recorded successful signup/reset outcomes; ESLint and TypeScript passed with zero findings; optimized 71-route production build and rebuilt Podman web image passed |
| 2026-07-23 | Rebuilt the normal-user appointments page with a mature high-contrast clinical surface, deterministic loading/empty states, responsive booking actions, patient-only navigation, protected page routing, and a single-navigation login handoff | Targeted ESLint, TypeScript, optimized 71-route container build, and diff checks passed; an isolated patient completed login in one request, opened appointments and its API, was denied clinician access, and was cleaned up; anonymous appointments redirected to login; all stack readiness checks passed |
| 2026-07-23 | Repaired Podman login access by splitting broad client throttling from account-specific failure buckets, clearing an account bucket after successful authentication, adding retry-time guidance, migrating the configured clinician into PostgreSQL, and correcting the verified screenshot account to administrator | Live limiter isolation returned 429 for the exhausted account and 401 for a separate account; temporary/legacy keys were removed; both privileged accounts have valid scrypt metadata and verified roles; all readiness probes passed; login TTFB measured about 13 ms |
| 2026-07-23 | Repaired the macOS Podman runtime, added hardened multi-stage images and full eight-component Compose orchestration, applied the Java production schema, added local-only transport validation without weakening production gates, and patched Next.js/runtime dependencies | Official Podman VM and all health gates passed; 8 migrations applied; 22-table disposable backup/restore passed; live workflow, security, connected-care, and chat-injection suites passed; production npm audit reported 0 vulnerabilities |
| 2026-07-18 | Created Dawki workflow microservice foundation | 6 unit tests passed; Python compilation passed |
| 2026-07-18 | Created the central Dawki delivery tracker | Tracker reviewed against current implementation and roadmap |
| 2026-07-18 | Connected Next.js to Dawki with typed proxy, structured fever intake, safe result rendering, and Java audit forwarding | 10 Python tests passed; TypeScript and targeted ESLint passed |
| 2026-07-18 | Added Java-backed appointment booking and persisted urgent/emergency clinician review operations | 3 Java tests, 10 Python tests, TypeScript and ESLint passed; live routine, urgent, and emergency smoke tests passed |
| 2026-07-18 | Fixed the global header overlap by keeping the sticky navigation in document flow | TypeScript and ESLint passed; dashboard, Dawki intake, and clinician queue returned HTTP 200 |
| 2026-07-18 | Restyled the contact page to match the shared healthcare gradient, glass surfaces, MUI controls, and responsive layout | TypeScript and ESLint passed; contact page returned HTTP 200 |
| 2026-07-18 | Added the governed medication-information knowledge base and disabled unreviewed recommendation, dosage, chat-generation, and keyword fallback paths | Schema validation, 7 medication knowledge tests, Python compilation, TypeScript, and targeted ESLint passed |
| 2026-07-18 | Added compact patient-facing disclaimers, MVP clinical-use terms, and the tenant-provided clinical-review ownership decision | TypeScript and targeted ESLint passed |
| 2026-07-18 | Added executable cross-service contracts for invalid intake, routine appointment booking, urgent/emergency queue persistence, legal review transitions, and cleanup | Live `npm run test:contracts` passed across Next.js, Dawki, and Java; TypeScript and targeted ESLint passed |
| 2026-07-18 | Connected Dawki results to persisted doctor verification through the existing telehealth video workflow, including clinician outcomes and audit events | 8 Java tests, TypeScript, targeted ESLint, and live requested → in-consultation → verified smoke test passed; telehealth handoff returned HTTP 200 |
| 2026-07-18 | Added safe microservice degradation, deadlines, bounded retries, circuit breakers, PHI-safe structured logging, rate limits, security headers, a tamper-evident audit chain, and signed audit export | 10 Java tests, TypeScript, targeted ESLint, live security smoke, and isolated unavailable-service failure injection passed |
| 2026-07-18 | Replaced the stalled default Turbopack production path with Webpack and removed build-time Google Font downloads | Optimized Next.js production build completed successfully with all 38 pages generated |
| 2026-07-18 | Added a responsive Dawki health-workflow panel to the main dashboard with fever-intake and clinician-review actions | TypeScript, targeted ESLint, and dashboard HTTP smoke check passed |
| 2026-07-18 | Added Dawki workflow and safety/security feature cards to the public landing page | TypeScript, targeted ESLint, and landing-page HTTP smoke check passed |
| 2026-07-18 | Rebuilt the landing and dashboard experience with restrained healthcare styling, a product-led Dawki hero, workflow preview, connected-care capabilities, safety proof, responsive navigation, full footer, and consistent operational cards | TypeScript, targeted ESLint, and optimized 38-page production build passed |
| 2026-07-18 | Replaced demo authentication with persisted scrypt credentials, email OTP verification, signed HttpOnly sessions, logout, password reset, route/role protection, session revocation, and patient ownership enforcement | Auth security smoke, Dawki security smoke, cross-service contracts, TypeScript, targeted ESLint, and optimized 46-page production build passed |
| 2026-07-18 | Fixed signup throttling by separating account creation and OTP resend buckets, hashing per-account limiter keys, and displaying `Retry-After` guidance | Auth security smoke, TypeScript, targeted ESLint, and production build passed |
| 2026-07-18 | Added PostgreSQL migrations and adapters for tenants, auth, consent, and Dawki journeys; local file persistence is now development-only | TypeScript and targeted ESLint passed; live PostgreSQL migration remains pending until Podman is installed and initialized locally |
| 2026-07-18 | Added append-only consent controls, privacy UI, care-navigation/telehealth enforcement, PHI data map, and incident-response starter | Consent lifecycle smoke passed grant, history, withdrawal, and refusal; auth and Dawki security smoke passed |
| 2026-07-18 | Added Redis-backed distributed rate limits/circuits, liveness/readiness endpoints, PostgreSQL/Redis Compose, environment template, production runbook, and CI foundation | 51-route production build, 10 Java tests, 16 Python tests, cross-service contracts, targeted ESLint, and high/critical npm audit gate passed |
| 2026-07-18 | Standardized local PostgreSQL and Redis containers on Podman Compose | Added Podman lifecycle scripts and Podman-first runbook; local execution awaits Podman installation |
| 2026-07-18 | Installed and diagnosed the local Podman 6 runtime | Compose configuration reached VM startup; AppleHV failed first-boot Ignition and Homebrew libkrun was blocked by krunkit 1.1.1 lacking `--timesync`; no containers or volumes were created |
| 2026-07-21 | Enabled constrained non-clinical Dawki chat on Gemini 3.1 Flash-Lite and added layered prompt-injection, secret-exfiltration, clinical-guidance, emergency, input, output, timeout, rate-limit, and PHI-safe audit controls | Live AI response passed; dedicated adversarial chat smoke, TypeScript, targeted ESLint, and targeted diff checks passed |
| 2026-07-21 | Connected authenticated Dawki chat to live Java scheduling with real slot offers, explicit patient confirmation, persisted booking details, date/time confirmation, ownership enforcement, audit events, and clinician-slot collision protection | End-to-end offer → confirm → persist → duplicate refusal → cancellation smoke passed; 11 Java tests, TypeScript, targeted ESLint, and diff checks passed |
| 2026-07-21 | Repaired telehealth theme contrast after the dark page gradient was removed, replacing translucent white-on-white panels with accessible clinical surfaces and readable text, fields, empty states, meeting cards, and patient history details | TypeScript and targeted diff checks passed; targeted ESLint completed with no errors (pre-existing explicit-any warnings remain) |
| 2026-07-21 | Upgraded signup validation with exact inline field errors, live password-match feedback, weak-to-very-strong password scoring, a country-code selector, country-specific mobile lengths, and normalized international numbers | Invalid-input API smoke returned precise full-name, mobile, email, and password errors; signup rendered HTTP 200; TypeScript, targeted ESLint, and diff checks passed |
| 2026-07-21 | Restricted expanded synthetic operations data to the allowlisted verified demo clinician and added clinician community applications with credential fields, email verification, pending-review lifecycle, and local/PostgreSQL persistence without automatic privileged access | Dashboard isolation smoke passed for the demo clinician versus another clinician and a patient; clinician signup validation and rendering, TypeScript, targeted ESLint, and diff checks passed |
| 2026-07-21 | Added Fahrenheit-first detailed fever intake, deterministic immediate actions for clinician unavailability, and a separate shadow-mode ML service trained reproducibly on the official CDC/NCHS 2022 NHAMCS ED public-use dataset | Trained on 9,908 eligible visits with documented AUROC 0.6455; live workflow returned an ML signal without changing its safety action; 11 workflow tests, 2 ML inference tests, TypeScript, ESLint, service health, and live API smoke passed |
| 2026-07-21 | Completed the Dawki operational-intelligence loop with a shared PHI-minimized event contract, W3C trace propagation, PostgreSQL/development persistence, booking/intake/follow-up/SLA/service detectors, five SLIs, restricted live alerts, and mandatory-reason actions routed into scheduling, support, clinical, or operations queues | Live operational smoke passed detection, SLI calculation, authorization, and persisted action routing; dashboard isolation, 11 Dawki tests, TypeScript, targeted ESLint, compilation, and diff checks passed |
| 2026-07-21 | Added MVP pilot deployment controls, including prototype/shadow/patient modes, single-tenant patient gating, required owner/approval declarations, an emergency pause switch, readiness blocking, expanded outcome SLIs, and owner-scoped PHI-minimized satisfaction feedback; documented shadow, pause, rollback, and go-live evidence requirements | Pilot-readiness smoke passed service/deployment gates, authentication, ownership, and feedback; operational smoke passed expanded SLIs; TypeScript, targeted ESLint, and the optimized 55-route production build passed |
| 2026-07-21 | Added the privacy/compliance engineering baseline: lifecycle and retention policy, privacy request ledger, JSON self-export with checksum, public notice, retention runner, TLS/at-rest/managed-secret readiness gates, mounted-secret support, legacy key redaction, fail-closed external clinical AI, vendor register, and DPDP/ABDM control map | Privacy-rights and vendor-boundary smoke suites passed; repository key scan, TypeScript, targeted ESLint, and production build passed; infrastructure, contracts, key rotation, and legal approval remain external gates |
| 2026-07-21 | Replaced direct Next.js model access with a governed Dawki assistant endpoint; added deterministic pre-retrieval safety, versioned allowlisted navigation retrieval, citations and full provenance, strict response validation, independent output blocking, a disabled-by-default shadow model gateway, and offline release thresholds | 24 Python tests passed; offline safety, citation, and schema metrics reached 100%; optimized 58-route production build passed; medication publication remains blocked on qualified clinical approval |
| 2026-07-21 | Removed the client-side prototype patient database from Telehealth; patient-history UI, directory API, history API, cache policy, and clinician verification controls now enforce authenticated role and allowlisted prototype access | Targeted ESLint and production build passed; dashboard-isolation smoke now covers direct patient-directory and health-history API denial |
| 2026-07-21 | Added private “My consultations” history for every signed-in user, backed by patient-scoped Java telehealth records; clinician completion notes are now explicitly patient-visible summaries, and the patient API returns only minimal consultation fields | Java ownership test, TypeScript production build, and private/no-store response checks passed |
| 2026-07-21 | Expanded the About page around Zentro’s mission to make healthcare workflows reachable from anywhere in seconds through one connected action, with Dawki’s role, care journey, trust principles, and clinical boundaries | Targeted ESLint and optimized 60-route production build passed |
| 2026-07-21 | Added the scoped HIPAA/BA assessment, incident/continuity procedures, compliance-claim release gate, and data/audit hardening | Optimized production build and compliance-claim scan passed; Java 17 suite passed 12/12 |
| 2026-07-21 | Added persisted fever-evaluation idempotency, versioned audit context, production PostgreSQL-only Java profile, and backup/audit review tooling | TypeScript production build passed; Java compilation and 12 tests passed |
| 2026-07-21 | Added the clinical-governance review pack, immutable protocol/approval records, 18-case red-flag corpus, proposed release gates, calibrated v2 shadow model, subgroup/drift evidence, and mandatory clinician override provenance | V2 same-split AUROC improved 0.6452 → 0.6925; 26 Dawki tests, 2 ML tests, 14 Java tests, Python compilation, and optimized 67-route production build passed; owner, external validation, pediatric gap, prospective evaluation, regulatory review, and clinical sign-off remain explicit NO-GO blockers |
| 2026-07-21 | Added private prescription/lab/document upload, consented clinician review, owner/tenant isolation, verified-only document statistics, integrity/duplicate controls, audited attachment download, privacy export metadata, and a production scanner/storage fail-closed boundary | End-to-end upload/isolation/review/withdrawal smoke passed; targeted ESLint, TypeScript, and optimized 71-route production build passed |
| 2026-07-21 | Rebuilt the canonical project README as an end-to-end product, architecture, feature, safety, security, deployment, testing, clinical-governance, and roadmap guide; marked the legacy documentation collection as historical and non-attestational | All local README links resolved, Markdown diff checks passed, stale-claim scan completed, and compliance-claim scope checks passed |
| 2026-07-21 | Created a principal-level, current-state Zentro system design with 16 color-coded Mermaid views covering the complete platform, frontend, backend, security trust boundaries, API ingress and catalogue, core sequences, data, deployment, operations, incidents, decisions, and NO-GO gates | All Mermaid fences and local links validated; Markdown diff and compliance-claim scope checks passed |
