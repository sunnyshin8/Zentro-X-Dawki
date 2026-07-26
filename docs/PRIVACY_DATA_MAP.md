# Dawki privacy data map

## Data classes and locations

| Data class | Examples | Primary store | Logging rule |
| --- | --- | --- | --- |
| Account identifiers | name, email, mobile | PostgreSQL `auth_users` | Never log values |
| Authentication secrets | password hash, OTP hash, session token | PostgreSQL / HttpOnly cookie | Never log or export |
| Consent | purpose, policy version, grant/withdrawal time | PostgreSQL `consent_records` | IDs and versions only |
| Health intake | age, temperature, symptoms, safety flags | Dawki request; governed journey store | Never log raw intake |
| Workflow decisions | risk, rule IDs, action, ruleset | PostgreSQL journey/event tables and audit | Allowed without raw symptoms |
| Clinical operations | appointments, review status, verification notes | Java service database | Restrict to tenant/owner roles |
| Privacy rights | request type, status, due date, outcome reason code | PostgreSQL `privacy_requests` | Never store request free text in operational logs |
| Patient feedback | 1–5 rating, next-step-clear boolean | Operational event store | No free text or raw health information |

## Current flow

Patient browser → authenticated Next.js boundary → persisted consent check → Dawki safety service →
Java scheduling/review/audit service. Correlation IDs connect operational records without putting raw
symptoms or contact details in application logs.

## Implemented lifecycle controls

- Versioned minimization and prototype retention schedule in `docs/privacy/DATA_LIFECYCLE_POLICY.md`.
- Authenticated, checksum-bearing JSON self-export for Zentro-managed account, consent, journey, and request data.
- Tracked access, correction, and identity-verification-gated erasure requests.
- Preview-first retention enforcement with recorded run evidence.
- Public privacy notice and authenticated consent/privacy-rights controls.
- External clinical AI and unapproved health-data vendors fail closed.

## Required owner decisions before pilot

- Name the data controller/processor for each deployment and select jurisdiction.
- Approve or amend the prototype schedule for clinical records, audit and backups under the selected jurisdiction.
- Appoint staff and finish cross-service execution for verified access, correction, export, and erasure requests.
- Document legal bases and permitted purposes for every vendor and integration.
- Approve breach notification, incident response, backup, restore, and disposal procedures.
- Approve the India DPDP/ABDM mapping with qualified counsel and determine HIPAA/BAA applicability for US deployments.

Supporting controls are in `docs/privacy/`; they are engineering evidence, not a compliance certification.
