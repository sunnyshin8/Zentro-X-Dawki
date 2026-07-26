# Dawki MVP pilot readiness

This runbook is an engineering gate, not clinical approval. Dawki remains an informational care-navigation
prototype. No real-patient activation is permitted until the named clinical, privacy, security, and operations
owners approve the selected clinic, protocol, population, exclusions, escalation process, and jurisdiction.

## Deployment controls

Set `DAWKI_DEPLOYMENT_MODE` to exactly one mode:

- `prototype`: authenticated prototype use; the UI continues to identify unapproved clinical rules.
- `shadow`: only the allowlisted demo clinician/admin can evaluate cases. Other users are refused.
- `patient`: new intakes are accepted only when every approval/ownership environment field is populated
  and the authenticated account belongs to the configured pilot tenant.

`DAWKI_PILOT_PAUSED=true` stops all new fever evaluations in every mode. The readiness endpoint reports
the deployment mode, missing requirements, pause state, Java/Dawki/ML health, and a blocked status when
the workflow must not receive traffic.

Patient mode requires all of these non-secret release declarations:

- `DAWKI_CLINICAL_APPROVAL_VERSION`
- `DAWKI_CLINICAL_OWNER`
- `DAWKI_OPERATIONS_OWNER`
- `DAWKI_PRIVACY_OWNER`
- `DAWKI_PILOT_TENANT_ID`
- `DAWKI_ESCALATION_CONTACT`

Populating a field records an engineering prerequisite only. It does not replace a signed approval record.

## Proposed narrow pilot boundary

The first live candidate is one outpatient clinic and the fever-navigation workflow only. Until the clinic and
clinical owner approve a protocol, use synthetic or properly deidentified staff-supervised shadow cases only.

Draft exclusions for clinical review are: minors, pregnancy, immunocompromise, inability to consent, and any
reported emergency red flag. This draft is intentionally conservative and is not approved medical guidance.
Excluded and emergency cases must use the clinic's approved human/downtime route; they must never be handled
by an ML score. The current ML model remains a research-only shadow signal and cannot alter patient action.

## Shadow-mode evidence

Before requesting patient activation:

1. Select the clinic, tenant, jurisdiction, clinical lead, operational lead, privacy lead, and escalation contact.
2. Obtain a versioned clinical approval for every rule, threshold, message, exclusion, and emergency route.
3. Set `DAWKI_DEPLOYMENT_MODE=shadow`, deploy, and confirm unauthorized patients receive a refusal.
4. Run the approved scenario set through routine, ambiguous, urgent, emergency, failure, and excluded cases.
5. Have a clinician compare every Dawki route to the approved expected route and record disagreements.
6. Confirm every urgent/emergency case appears in the review queue and is acknowledged/resolved within policy.
7. Export and verify the signed audit evidence. Review tenant isolation and PHI-safe logs.
8. Record metric results, incidents, overrides, unresolved defects, and the release decision.

## Pilot measures

The restricted operations dashboard calculates these PHI-minimized measures for its selected window:

- service availability and p95 latency;
- intake completion and explicit abandonment rate;
- appointment booking completion;
- escalation rate and acknowledgement within configured SLA;
- high-risk review coverage and p95 review resolution time;
- audit coverage; and
- average structured satisfaction plus response count.

Safety evaluation also requires a clinician-owned labeled scenario dataset and agreed false-negative/false-positive
thresholds. Dashboard telemetry alone cannot establish clinical safety. Targets must be written and approved before
the pilot; do not invent targets from prototype data.

## Pause criteria

Immediately set `DAWKI_PILOT_PAUSED=true` when any of these occurs:

- a missed or incorrectly downgraded emergency/red-flag case;
- an urgent/emergency result without a persisted human-review route;
- review SLA monitoring or the clinician queue is unavailable;
- an authentication, authorization, tenant-isolation, consent, or PHI exposure incident;
- an audit gap that prevents reconstruction of a patient-facing recommendation;
- readiness is red for a required service or persistent downstream failure affects safe routing; or
- the named clinical, privacy, security, or operations owner requests a pause.

## Rollback procedure

1. Set `DAWKI_PILOT_PAUSED=true` in the deployment configuration and roll out/restart the web tier.
2. Confirm `/api/health/ready` returns `503`, `pilot.status` is `paused`, and a new evaluation is refused.
3. Route active urgent work to the clinic's approved downtime process. Do not delete queue or audit evidence.
4. Preserve signed audit exports, operational events, release identifiers, and incident timestamps.
5. Revert the application/model/protocol release only through the normal controlled deployment process.
6. Validate migrations and data integrity, then repeat readiness, security, contract, and shadow scenario tests.
7. Resume only after the accountable owners document approval; clear the pause flag in a separate reviewed change.

## Go-live sign-off record

The release record must link evidence and name an approver for every row:

| Gate | Required evidence | Status |
| --- | --- | --- |
| Clinical | Protocol version, scenario-set results, safety thresholds, clinical owner signature | Pending |
| Privacy | Population/jurisdiction, consent, minimization, retention, vendor and incident review | Pending |
| Security | Threat/tenant tests, secrets, encryption, access/MFA, dependency and incident review | Pending |
| Operations | On-call/SLA, downtime drill, alerts, capacity, backup and restore evidence | Pending |
| Product | Clinic, population/exclusions, support training, feedback and stop criteria | Pending |
