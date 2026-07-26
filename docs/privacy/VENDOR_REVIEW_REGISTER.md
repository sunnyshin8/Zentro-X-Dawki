# External health-data vendor review register

Review date: 2026-07-21  
Decision: **no external vendor is approved to receive real patient health data**

Marketing claims and public documentation are evidence inputs, not contractual approval. Each production tenant
must approve the processor purpose, data categories, locations, subprocessors, retention/deletion, incident terms,
audit rights, security evidence, and required data-processing agreement.

| Vendor/integration | Intended data | Preliminary finding | Enforced decision | Evidence still required |
| --- | --- | --- | --- | --- |
| Google Gemini API/AI Studio | Platform-navigation prompts; legacy routes attempted clinical/vitals/medication data | Current Gemini terms prohibit clinical-practice/medical-advice use. Unpaid terms warn not to submit sensitive, confidential, or personal information; paid terms provide processor treatment but still retain restricted-use and regional considerations. | All clinical Gemini paths are fail-closed. General external AI is also disabled by vendor policy. Appointment actions and deterministic routing remain local. | Contract/DPA, paid-project proof, age/access design, region/subprocessors, deletion/retention, healthcare-use legal opinion |
| CyborgDB / `api.cyborg.co` | Curated knowledge embeddings and queries | Current product material describes self-hosted/VPC encrypted deployment, but this repository points to a hosted API origin. The deployed product, data path, key custody, terms, and processor role are not verified. | No patient record or raw intake may be indexed; retrieval remains approval-gated. Not approved for PHI. | Architecture/data-flow attestation, contract/DPA, hosting region, subprocessor list, tenant keys, deletion and incident SLA |
| Gmail/Google Workspace SMTP | Email address and OTP/reset message | Suitable only for account security messages in the prototype. Consumer Gmail and a personal app password are not an approved healthcare messaging arrangement. | No health details in email. Not approved for clinical reminders or PHI. | Workspace organisation account, DPA, admin controls, access logs, retention, region and incident terms |
| Public `meet.jit.si` | Video/audio and optional participant-entered metadata | Jitsi states public-host analytics are used and E2EE does not cover all features. Public-room configuration is not controlled by Zentro. | Not approved for real clinical consultation. Prototype-only; never put journey/health details in room names or chat. | Self-hosted or contracted deployment, authentication, E2EE configuration, DPA, recording prohibition, logs/retention, region and subprocessors |
| Future SMS/WhatsApp | Phone number and message content | No provider selected. | Disabled for health content. | Provider selection, consent, templates, DPA, region, retention, delivery logs and opt-out |
| Future cloud PostgreSQL/Redis/object storage | All persisted classes and backups | Provider not selected. | Production blocked until selected and reviewed. | Encryption/KMS, workload identity, backups/deletion, region, audit logs, DPA and incident SLA |

Primary vendor evidence reviewed:

- [Gemini API Additional Terms](https://ai.google.dev/gemini-api/terms)
- [Gemini API billing and paid-tier data handling](https://ai.google.dev/gemini-api/docs/billing)
- [Jitsi Meet security and privacy](https://jitsi.org/security/)
- [CyborgDB product security description](https://www.cyborg.co/cyborgdb/)
- [CyborgDB security overview](https://docs.cyborg.co/versions/v0.15.x/intro/security-overview)

## Approval gate

Set `VENDOR_REVIEW_APPROVED=true` only after the accountable privacy/security owner links signed evidence for every
enabled vendor. This flag is a release declaration, not approval by itself. Any new destination or material vendor
term change reopens the review.

