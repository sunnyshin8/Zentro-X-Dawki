# Dawki production foundation

This is an engineering baseline, not a production approval. Clinical, privacy, security, and regulatory
owners must complete the outstanding controls in `DAWKI_TODO.md` before real patient use.

## Local infrastructure

1. Install Podman using the official macOS installer (the Podman project does not recommend the
   community Homebrew CLI package for stable macOS VM operation). Initialize its VM with
   `podman machine init` followed by `podman machine start` (initialization is required only once).
2. Start the shared stores with `npm run infra:up` (Podman Compose reads `compose.dawki.yml`).
3. Copy `config/env.example` values into a gitignored `.env.local`, replacing every placeholder.
4. Apply schema changes: `npm run db:migrate`.
5. Start the Java service on `8081`, Dawki on `8082`, and Next.js on `3000`.
6. Check `/api/health/live` and `/api/health/ready` before sending traffic.

Use `npm run infra:status` to inspect PostgreSQL and Redis. `npm run infra:down` stops the containers
without deleting their named volumes. Do not use `down --volumes` unless database deletion is intended
and separately approved.

For Podman 6 with the `libkrun` provider, verify that `krunkit --version` is at least 1.2.0 because the
generated VM command uses `--timesync`. Prefer the helper shipped by the official Podman installer so
the CLI, VM image, and provider remain version-aligned.

Production readiness requires PostgreSQL, Redis, Java, Dawki, the shadow ML service, `AUTH_SESSION_SECRET`, and mail
credentials. Local development keeps explicit file/process fallbacks so contributors can work without
shared infrastructure; those fallbacks are refused in production.

Production readiness also requires verified HTTPS service origins, `rediss://`, certificate-verified PostgreSQL,
at-rest encryption evidence, a managed secret provider, and absence of public secret variables. See
`docs/privacy/ENCRYPTION_AND_SECRET_MANAGEMENT.md`.

Pilot deployment modes, approval declarations, the emergency pause switch, shadow procedure, stop criteria,
and rollback steps are defined in `docs/pilot/MVP_PILOT_READINESS.md`.

## Deployment order

1. Provision private PostgreSQL and Redis with encryption, backups, monitoring, and restricted network access.
2. Store credentials in the platform secret manager; do not place credentials in source or images.
3. Run `npm run db:migrate` as a one-at-a-time release job.
4. Deploy Java, Dawki, and Dawki ML, verify their health endpoints, then deploy the web application.
5. Require the web readiness endpoint to pass before admitting traffic.
6. Run type checking, the optimized build, Java/Python tests, dependency scanning, and the live smoke suites.

## Required operational work before pilot

- Validate migration, backup, restore, Redis failover, and multi-instance behavior in the selected hosting platform.
- Add alerting for readiness, downstream latency/errors, circuit openings, queue SLA, audit failures, and database capacity.
- Name security and clinical incident owners and complete a downtime exercise using `INCIDENT_RESPONSE.md`.
- Define retention, deletion, export, key rotation, access review, and signed-audit archival procedures.
- Pin and review container images and produce a software bill of materials for each release.

## Verification commands

```text
npm run db:migrate
npx tsc --noEmit
npm run build
npm run test:auth
npm run test:consent
npm run test:privacy-rights
npm run test:vendor-boundary
npm run test:security
npm run test:contracts
npm audit --audit-level=high
```
