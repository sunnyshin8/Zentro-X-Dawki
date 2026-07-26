# Dawki data minimization, retention, deletion, and export policy

Policy version: `dawki-data-lifecycle-v1`  
Scope: development and synthetic-data prototype  
Owner approval: required before patient mode

This policy defines the engineering defaults. A deploying clinic must approve a jurisdiction-specific
retention schedule and legal holds before real-patient processing. Until then, patient mode remains blocked.

## Minimization rules

| Data | Permitted minimum | Prohibited |
| --- | --- | --- |
| Account | Name, normalized email, international mobile number, role | Government ID, payment data, unrelated demographics |
| Fever intake | Age, Fahrenheit temperature/method, duration, selected/custom symptoms, safety flags, optional vitals | Names, contact details, record numbers, addresses, documents |
| Journey | State, risk band, matched rule IDs, ruleset/model version, action status | Raw free-text intake or contact details |
| Operations | Opaque tenant/journey/trace references, outcome, latency, reason codes | Symptoms, names, email, mobile, clinical notes |
| Feedback | Rating 1–5 and next-step-clear boolean | Free text |
| Health document | Patient-selected category, original file, date, MIME type, size, checksum, consent and review state | Automatic diagnosis, medication recommendation, unverified extracted values in clinical statistics, model-training use |
| AI chat | Platform-navigation question after identifier and clinical-content screening | Clinical decision requests, identifiers, records, secrets |

The fever API rejects identifier-like content in symptom text. Raw intake is processed transiently by Dawki;
the journey store keeps only the decision context needed for safety traceability.

## Retention schedule

| Record | Prototype default | Disposal/qualification |
| --- | ---: | --- |
| OTP | 10 minutes | Delete after expiry; retention job removes expired rows |
| Idempotency response | Until `expires_at` | Delete after expiry |
| Unverified account | 7 days | Planned cleanup; must not delete a referenced record |
| Active account | Account lifetime | Erasure request starts verification and legal-hold review |
| Consent history | 7 years after last event | Preserve proof of grant/withdrawal unless deploying counsel approves another period |
| Dawki journey decision record | 365 days for prototype | No real-patient use until the clinic approves its medical-record schedule |
| Operational event | 90 days | Automated preview/apply job; contains no raw PHI by policy |
| Completed operational action | 365 days | Open actions are never automatically removed |
| Audit record/hash chain | 7 years | Preserve chain integrity and applicable legal holds |
| Completed privacy request | 3 years | Preserve decision/status evidence, not request free text |
| Uploaded health document | Tenant-approved medical-record schedule; pending prototype uploads require review | No automatic deletion until identity, legal/clinical hold, consent, review, backup, and clinic retention obligations are resolved |
| Backup | Maximum 35 days after source deletion | Hosting provider must prove expiry and destruction |

`scripts/enforce-retention.mjs` defaults to preview. Deletion requires both `--apply` and
`RETENTION_APPLY=true`. Each run writes its mode, policy version, periods, and counts to `retention_runs`.
It currently enforces only records that can be safely deleted without a clinic-specific medical-record decision.

## Data-principal requests

- `/api/privacy/export` provides an authenticated JSON export of the Zentro account, consent, Dawki journey,
  health-document metadata, and privacy-request stores, with a SHA-256 response checksum. Binary documents
  remain separately downloadable through the authenticated owner-scoped handler.
- `/api/privacy/requests` accepts and tracks access, correction, and erasure requests.
- The self-service export excludes credential material by design.
- Clinic-held scheduling, clinician-review, telehealth, audit, and legally retained records require the tracked
  access process until tenant-aware Java export is implemented.
- Erasure is not automatic. It requires identity verification, dependency discovery, legal-hold review, clinic
  approval where clinical records are involved, execution across processors/backups, and an auditable outcome.
- Withdrawal stops new consent-dependent processing but does not silently destroy legally retained evidence.

## Erasure outcome rules

The privacy owner must record one outcome:

- `COMPLETED`: all eligible records were erased or irreversibly anonymized;
- `PARTIALLY_COMPLETED`: specified records were retained under an identified legal/clinical hold; or
- `REJECTED`: the request could not be fulfilled, with a stable reason code and grievance route.

Passwords, OTPs, session tokens, and service credentials are never included in export responses. Audit evidence
must record the request and outcome without copying the exported personal data into logs.
