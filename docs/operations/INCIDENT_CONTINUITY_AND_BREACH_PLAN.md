# Incident, breach, backup, and disaster-recovery plan

This procedure is operationally complete as a template but not exercised. Real deployment remains blocked
until the deployment owner assigns named people and completes a timestamped backup/restore and incident drill.

## Required roles

Incident commander, security lead, privacy/breach lead, clinical safety lead, infrastructure recovery lead,
customer/clinic incident lead, communications lead, and qualified legal counsel must be entered in the
deployment secret/configuration system. No role may depend on a single unreachable person.

## Severity and first response

- `SEV-1`: patient-safety impact, confirmed/likely PHI compromise, widespread unavailability, or integrity loss.
- `SEV-2`: material degradation, contained unauthorized access, or recovery objective at risk.
- `SEV-3`: limited issue with no current patient-safety or protected-data impact.

For SEV-1: open an incident record immediately; pause unsafe Dawki workflows; route urgent journeys to the
clinic downtime channel; revoke exposed credentials; isolate affected integrations; preserve immutable logs,
snapshots, and signed audit exports; and notify the named security, privacy, clinical, and customer leads.
Do not delete, edit, or publicly speculate about evidence.

## Breach assessment

Legal/privacy leads determine applicable law. For a potential HIPAA breach, document the information and
identifiers involved, likely unauthorized recipient, whether data was acquired/viewed, and mitigation. HHS
presumes an impermissible use/disclosure is a breach unless the documented assessment supports a low
probability of compromise. Notification decisions, recipients, content, dates, and proof must be retained.
HHS deadlines are outer limits, not internal response targets.

## Recovery objectives and order

Initial engineering targets, subject to tenant approval: PostgreSQL RPO 24 hours and RTO 4 hours; service
configuration RPO 24 hours and RTO 2 hours. Restore into an isolated environment first. Verify backup checksum,
schema migrations, tenant isolation, record counts, newest timestamps, audit-chain integrity, authentication,
consent enforcement, appointment ownership, and Dawki safe failure before gradual reactivation.

Recovery order: secrets/identity → PostgreSQL → Redis (rebuildable state only) → Java audit/workflow → Dawki
deterministic service → web → optional ML and external integrations. Keep external AI/messaging disabled until
privacy and security leads approve reconnection.

## Exercises and evidence

Quarterly and before first production use: create an encrypted backup; restore it to a disposable isolated
database; run integrity and tenant-isolation checks; record start/end times and achieved RPO/RTO; destroy the
test copy securely; run a SEV-1 tabletop; record gaps, owners, deadlines, and retest evidence. Store the exercise
record outside the application database so it survives a database incident.

See `INCIDENT_RESPONSE.md` for the short checklist and `PRODUCTION_FOUNDATION.md` for release ordering.
