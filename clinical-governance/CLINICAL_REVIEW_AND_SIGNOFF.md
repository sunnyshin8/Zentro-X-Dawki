# Fever protocol clinical review and sign-off

Status: **BLOCKED — no clinical safety owner or qualified reviewer is recorded.**

This form must be completed by accountable humans. Engineering must not fill clinical or regulatory
approvals on their behalf.

## Accountable roles

| Role | Name | Registration / qualification | Organization | Date | Signature / approval reference |
|---|---|---|---|---|---|
| Clinical safety owner |  |  |  |  |  |
| Independent clinical reviewer |  |  |  |  |  |
| Regulatory owner |  |  |  |  |  |
| Privacy/security approver |  |  |  |  |  |

## Required review

Review the SHA-256-bound protocol in
`protocols/fever-prototype-0.1-not-clinically-approved.json` and record each outcome:

- [ ] Every emergency rule, message, and operational escalation is accepted or changed.
- [ ] Every urgent rule, threshold, boundary case, and message is accepted or changed.
- [ ] Routine and incomplete-information behavior is accepted or changed.
- [ ] Pediatric, pregnancy, and immunocompromised behavior is accepted or changed.
- [ ] The synthetic red-flag corpus is clinically reviewed and expanded with representative cases.
- [ ] False-negative and false-positive limits are approved with rationale.
- [ ] Human override and emergency-service language are approved.
- [ ] External validation population and prospective silent-evaluation protocol are approved.
- [ ] Applicable device/CDS, privacy, and deployment obligations are assessed.

## Current evidence and explicit blockers

- Deterministic corpus: 18/18 engineering conformance cases pass; this is not clinical validation.
- Shadow v2 internal holdout: AUROC 0.6925, recall 0.9083, precision 0.1888, Brier 0.1266.
- Pediatric internal subgroup recall is 0.6053 at the registered operating threshold. This is a release
  blocker and demonstrates why the model must remain shadow-only.
- No external dataset, local target-population validation, prospective evaluation, or regulatory approval exists.

Final status: **NOT APPROVED FOR REAL-PATIENT PILOT** until all required approvers sign a new immutable
approval record and the deployment readiness gate verifies it.

