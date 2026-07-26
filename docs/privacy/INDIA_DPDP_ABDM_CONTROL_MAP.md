# India DPDP and ABDM control map

Assessment date: 2026-07-21  
Scope: Dawki MVP prototype  
Status: engineering mapping complete; legal applicability and production approval pending

This is an implementation crosswalk, not legal advice. The deploying organisation must determine whether it is
the Data Fiduciary, Data Processor, Health Information Provider/User, or another ABDM ecosystem role. It must also
confirm the staged commencement dates of the DPDP Act and Rules for the intended launch date.

Primary sources:

- [Digital Personal Data Protection Act, 2023](https://www.meity.gov.in/writereaddata/files/Digital%20Personal%20Data%20Protection%20Act%202023.pdf)
- [MeitY Digital Personal Data Protection Rules, 2025 and enforcement material](https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa)
- [ABDM Health Data Management Policy](https://abdm.gov.in/static/media/health_management_policy_bac9429a79.80f74bc3e039c00acd4f.pdf)
- [ABDM policy and handbook resources](https://abdm.gov.in/resources/handbook)

## DPDP control mapping

| Requirement area | Dawki control/evidence | Status before patient use |
| --- | --- | --- |
| Lawful purpose, notice and consent (Act ss.4–7; Rules notice requirements) | Purpose-specific consent records and withdrawals; public notice; no marketing implied | Partial: controller identity, lawful basis, languages and final notice approval required |
| Fiduciary responsibility and processor contracts (s.8) | Vendor register, data map, operational/audit evidence | Blocked: named fiduciary and signed processor contracts absent |
| Accuracy where used for decisions/disclosure (s.8) | Structured validated input, clinician review, versioned rules | Partial: correction workflow execution and clinical approval pending |
| Technical/organisational safeguards and breach duties (s.8; Rules security/breach) | TLS/readiness gates, protected persistence, PHI-safe logs, incident starter, hash-chained audit | Partial: infrastructure encryption proof, named responders and exercises pending |
| Erasure when purpose ends/consent withdrawn, subject to law (s.8) | Defined schedule, retention preview/apply job, tracked erasure request | Partial: cross-service erasure and clinic legal-hold schedule pending |
| Children (s.9) | No clinical AI; pilot draft excludes minors; structured age | Blocked: verifiable parental consent and no-detriment controls are not implemented |
| Significant Data Fiduciary duties (s.10, if designated) | Initial DPIA/control map and audit design | Blocked: designation assessment, India DPO, independent audit and periodic DPIA pending |
| Access, correction, erasure and grievance (ss.11–13) | JSON self-export plus tracked access/correction/erasure queue and 30-day target | Partial: named grievance officer and Java/processor execution pending |
| Cross-border processing (s.16 and applicable notifications) | Vendor register requires regions/subprocessors | Blocked: no approved hosting/vendor geography |
| Retention/notice/security details under 2025 Rules | Versioned lifecycle/security policies and readiness declarations | Partial: legal review of effective dates and final notices pending |

## ABDM Health Data Management Policy mapping

| Policy area | Dawki control/evidence | Status before ABDM integration |
| --- | --- | --- |
| Collection limited to necessary data (cl.7; cl.26.6) | Data inventory, structured fever fields, identifier rejection, no raw intake logs | Implemented for MVP boundary |
| Free, informed, specific and withdrawable consent (cls.8–10; cl.26.4) | Purpose/version/timestamp/status ledger and UI withdrawal | Partial: approved multilingual notice and ABDM consent artefacts pending |
| Data-principal rights and deletion/opt-out (cls.14–16) | Self-export and tracked rights requests | Partial: cross-provider execution and ABHA de-linking not implemented |
| Privacy by design, purpose and storage limitation (cl.26) | Lifecycle policy, governed journeys, patient-mode gates | Partial: annual review and approved clinic retention schedule pending |
| Security, encryption and ISO 27001 expectations (cl.27.1) | Encryption standard, readiness gates, incident/audit controls | Blocked: independent evidence/certification and production infrastructure pending |
| Processor due diligence/contracts (cl.27.2) | Vendor register and fail-closed AI/telehealth decisions | Blocked: signed contracts and processor audits absent |
| DPIA for new/high-risk technology (cl.27.3) | This map, ML model card and pilot risk controls | Partial: accountable DPO approval and formal DPIA required |
| Lifecycle, request and disclosure records (cls.27.4–27.5; cl.30) | Consent, privacy request, trace, audit and operational records | Partial: disclosure register and tenant-aware Java audit/export pending |
| Consent-bound sharing and no onward disclosure (cls.28–30) | Telehealth consent and purpose enforcement | Partial: ABDM-compliant consent manager/integration not implemented |
| Grievance within one month and breach procedure (cls.32–33) | 30-day request target and incident starter | Blocked: named/public grievance officer, contact and exercised breach workflow absent |

## Release decision

Engineering controls reduce risk but do not establish compliance. Keep `INDIA_COMPLIANCE_REVIEW_APPROVED=false` and
patient mode disabled until Indian counsel/privacy leadership confirms role, notices, children strategy, grievance
officer, data locations, contracts, retention law, breach workflow, and whether ABDM sandbox/certification is required.

