# Data and audit foundation

Implemented controls:

- PostgreSQL schemas and a transactional, ordered migration runner.
- Persisted idempotency request hashes, in-progress exclusion, response replay, and key/payload conflict refusal for fever evaluation.
- Tenant, actor, correlation, ruleset, protocol, model, knowledge-source, and decision version context in fever workflow events.
- PHI-minimized logs, SHA-256 chained Java audit records, key-controlled export, and HMAC-signed export verification.
- Production Java profile that refuses H2, disables prototype patient seeding, requires PostgreSQL, and validates schema.
- Encrypted-storage-gated PostgreSQL custom backup, SHA-256 manifest, and `pg_restore --list` archive verification commands.

Required evidence before production:

- Apply and validate migrations against the selected PostgreSQL service.
- Restore a backup into a disposable isolated database and test integrity, tenant isolation, newest timestamps, and achieved RPO/RTO.
- Assign an audit reviewer and schedule `npm run audit:review` in the approved operations environment.
- Extend idempotency/outbox handling to every remaining mutation and test crash recovery between external side effects and local commits.
