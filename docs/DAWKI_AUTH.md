# Dawki authentication

The MVP authentication flow provides server-side user persistence, `scrypt` password hashing, email
OTP verification, password reset, rate limits, signed `HttpOnly` session cookies, and protected routes.

## Required production configuration

- `AUTH_SESSION_SECRET`: a randomly generated secret of at least 32 bytes, stored in a secret manager.
- `EMAIL_USER`: Gmail/Google Workspace SMTP account used to send OTP messages.
- `EMAIL_PASSWORD`: an app password for that account.
- `EMAIL_FROM`: optional verified sender address.

When mail credentials are absent in development, the API returns a clearly labelled development OTP to
the local UI. This behavior is disabled in production. Production startup refuses to create or verify a
session without `AUTH_SESSION_SECRET`.

## Persistence boundary

When `DATABASE_URL` (or `POSTGRES_URL`) is configured, accounts and OTP records use PostgreSQL with
transactional updates and tenant-scoped email uniqueness. Run `npm run db:migrate` before starting the
application. The `data/auth/auth.json` adapter remains available only for local development; production
fails closed when PostgreSQL is absent.

Before a real pilot, select managed PostgreSQL and transactional email providers, add MFA for privileged
roles, security-event auditing, credential-breach checks, and administrative clinician/guardian
provisioning.
