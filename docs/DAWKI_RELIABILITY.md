# Dawki reliability controls

## Runtime configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `DAWKI_SERVICE_URL` | `http://localhost:8082` | Dawki workflow service origin |
| `DAWKI_SERVICE_TIMEOUT_MS` | `5000` | Workflow request deadline |
| `JAVA_SERVICE_URL` | `http://localhost:8081` | Scheduling, reviews, verification, and audit origin |
| `JAVA_SERVICE_TIMEOUT_MS` | `2500` | Java request deadline |
| `DATABASE_URL` | unset | PostgreSQL connection used by auth, consent, and Dawki journeys |
| `REDIS_URL` | unset | Shared rate-limit and circuit-breaker state |
| `AUDIT_EXPORT_ACCESS_KEY` | unset | Separate key required in `X-Audit-Export-Key` |
| `AUDIT_EXPORT_SIGNING_KEY` | unset | HMAC-SHA256 signing secret; must differ from the access key |

Audit export intentionally returns `503` until both audit secrets are configured. Store the secrets in
the deployment secret manager, rotate them under an incident procedure, and never expose them through
`NEXT_PUBLIC_*` variables.

## Failure behavior

- Reads return `503`, `Retry-After`, `Cache-Control: no-store`, and an explicit unavailable state. An
  empty response must not be interpreted as no appointments or no reviews.
- Mutations are not automatically retried, preventing duplicate appointments, reviews, and status
  transitions. The UI must confirm the persisted result before continuing.
- Safe GET requests receive one bounded retry; workflow mutations are never retried automatically. Each downstream service has a three-failure circuit
  breaker with a 15-second recovery window.
- Logs contain named events, correlation IDs, service names, attempts, and error classes only. Patient
  names, symptoms, notes, medication data, request bodies, and raw downstream responses are excluded.
- Audit metadata is redacted before persistence. New events form a SHA-256 chain; exports include the
  exact signed payload and an HMAC-SHA256 signature for offline verification.

## Production follow-ups

When `REDIS_URL` is configured, rate-limit buckets and circuit-breaker state are shared across application
instances. Development can fall back to process-local protection; production returns `503` if configured
Redis protection becomes unavailable. The deployment proxy must replace (not trust arbitrary
client-supplied) forwarding headers. Restrict Java and Dawki ports to the private service network, add
authenticated service identities, and schedule signed audit exports to write-once storage.
