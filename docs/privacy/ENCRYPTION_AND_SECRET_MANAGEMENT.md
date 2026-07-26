# Encryption and managed-secret standard

Standard version: `dawki-security-storage-v1`

## Production requirements

- Browser traffic terminates at TLS 1.2 or newer; HTTP redirects to HTTPS and HSTS is enabled at the ingress.
- Every web-to-service URL uses `https://`. The reliability client refuses plaintext HTTP in production.
- PostgreSQL uses certificate-verified TLS. Production code enables verification and readiness requires
  `POSTGRES_SSL=true`.
- Redis uses `rediss://`; the production client refuses plaintext Redis.
- PostgreSQL volumes, Redis persistence, Java databases, object storage, snapshots, and backups use provider-managed
  encryption at rest with documented key ownership and rotation.
- Production readiness remains blocked until `TLS_ENFORCED=true` and
  `DATA_AT_REST_ENCRYPTION_CONFIRMED=true` reflect verified infrastructure evidence.

Application code cannot prove disk/snapshot encryption. The infrastructure owner must attach provider evidence,
key identifiers, rotation policy, restoration test, and access policy to the release record.

## Secret handling

- No secret may use a `NEXT_PUBLIC_*` name.
- `secretValue(NAME)` resolves `NAME_FILE` first, enabling Podman/Kubernetes/cloud CSI mounted secrets, with
  environment fallback for local development.
- Production must declare `SECRET_PROVIDER=managed_environment` or `mounted_files` and
  `MANAGED_SECRETS_CONFIRMED=true`.
- Separate secrets are required for sessions, SMTP, Gemini, Cyborg, database, Redis, audit-export access,
  and audit-export signing. The access and signing keys must differ.
- Secret values must never appear in Git, Markdown, build logs, images, frontend bundles, support tickets, or audit metadata.
- Access follows least privilege; production retrieval is audited; rotation occurs at least every 90 days and
  immediately after exposure, personnel change, or suspected compromise.

Legacy documentation contained API-key-shaped Google values. They were redacted on 2026-07-21. Redaction does not
revoke a key: the Google project owner must rotate/revoke every exposed key and review its usage logs before release.

## Deployment evidence

The security sign-off must record:

1. secret-manager product/project and workload identity;
2. secret names and consumers (never values);
3. last/next rotation dates and emergency rotation test;
4. TLS certificates, expiry monitoring, and internal service identity;
5. database/cache/storage/backups encryption settings and KMS key ownership; and
6. proof that no secret-bearing `NEXT_PUBLIC_*` variable exists in the built frontend.

