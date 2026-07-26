# Dawki local setup

Dawki is an informational care-navigation prototype. Do not use real patient data or make diagnosis,
prescribing, dosage, or treatment decisions with this development build.

## Prerequisites

- Node.js 22 and npm
- Python 3.12
- Java 17 and Maven 3.9+
- Podman for macOS from the official Podman installer

## 1. Configure the environment

From the `Zentro` project directory:

```bash
cp config/env.example .env
openssl rand -hex 32
```

Put the generated value in `.env` as `AUTH_SESSION_SECRET`. Replace the mail placeholders with a
dedicated Gmail/Google Workspace account and app password. Never commit or share `.env`.

The included local PostgreSQL password is development-only. Change it for any shared environment and
keep `DATABASE_URL` consistent with `LOCAL_POSTGRES_PASSWORD`.

## 2. Initialize Podman

Install Podman using the official macOS installer. Initialize the VM once:

```bash
podman machine init --cpus 4 --memory 6144 --disk-size 50 zentro-podman
podman machine start zentro-podman
podman system connection default zentro-podman
```

If `zentro-podman` already exists, skip `machine init`. On systems that still resolve an older Homebrew
binary first, either correct `PATH` or prefix commands with `PATH=/opt/podman/bin:$PATH`.

Confirm the engine is reachable:

```bash
podman info
podman run --rm docker.io/library/alpine:3.21 echo podman-runtime-ok
```

## 3. Build and start the complete stack

The Compose file includes PostgreSQL, Redis, a one-shot migration job, Java workflow, Dawki workflow,
Dawki shadow ML, governed retrieval, and the Next.js web/BFF:

```bash
npm install
npm run infra:config
npm run infra:build
npm run infra:up
npm run infra:status
```

Migrations run automatically and repeat safely. The web container starts only after PostgreSQL, Redis,
Java, Dawki, ML, retrieval, and migration gates succeed.

## 4. Verify readiness

```bash
npm run infra:ready
```

Open `http://localhost:3000`. Verify:

- Web liveness: `http://localhost:3000/api/health/live`
- Full readiness: `http://localhost:3000/api/health/ready`
- Governed retrieval: `http://localhost:8000/health`
- Dawki service: `http://localhost:8082/health`
- Dawki shadow ML: `http://localhost:8083/health`
- Java service: `http://localhost:8081/actuator/health`

All published ports bind to `127.0.0.1`; service-to-service calls remain on the private Compose network.
The explicit local-container flag permits plaintext traffic only for this local validation topology.
Production readiness still requires TLS, managed secrets, and at-rest-encryption evidence.

## 5. Run verification suites

```bash
npx tsc --noEmit
npm run build
npm audit --omit=dev
npm run test:connected-care
npm run test:chat-security
AUTH_TEST_DATABASE_URL='postgresql://dawki:dawki-local-only@127.0.0.1:5432/dawki' npm run test:security
AUTH_TEST_DATABASE_URL='postgresql://dawki:dawki-local-only@127.0.0.1:5432/dawki' npm run test:contracts
```

Change the test database URL if `LOCAL_POSTGRES_PASSWORD` or the host port was changed. The helper only
elevates and removes randomized `automated-…@example.invalid` test accounts.

## 6. Useful lifecycle commands

```bash
npm run infra:status
npm run infra:logs
npm run infra:ready
npm run infra:down
```

## Stop local infrastructure

```bash
npm run infra:down
podman machine stop zentro-podman
```

`infra:down` preserves PostgreSQL and Redis named volumes. Do not add `--volumes` unless local database
deletion is intentional.
