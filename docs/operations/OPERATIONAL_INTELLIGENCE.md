# Dawki operational intelligence runbook

## Scope and safety boundary

This subsystem observes workflow reliability and recommends bounded operational actions. It does not
diagnose, prescribe, change a Dawki risk result, close a clinical review, or replay a clinical payload.
The live dashboard and API are restricted to the allowlisted demo clinician until tenant identifiers
are propagated into the Java scheduling and review records.

## Event and trace contract

The language-neutral contract is `contracts/operational-event.schema.json`; the TypeScript model is
`src/types/operational.ts`. Events contain identifiers, state, latency, error codes, and bounded scalar
metadata only. Symptoms, names, phone numbers, addresses, notes, and request/response bodies are forbidden.

Every outbound call made through `reliableFetch` now carries:

- `X-Correlation-ID` for journey-level correlation.
- W3C `traceparent` with a 32-character trace ID and 16-character span ID.
- persisted start, completion, retry, failure, and circuit-open events.

The Dawki workflow forwards these headers to the shadow ML service. Event persistence uses PostgreSQL
in configured environments and a permission-restricted local file in development.

## Detectors

| Detector | Condition | Default action |
| --- | --- | --- |
| Failed booking | One failed booking in the analysis window | Safe retry request |
| Repeated booking failure | Two or more failures for the same subject | Route to support |
| Abandoned intake | Explicit page-abandon event or no completion after 15 minutes | Route to support |
| Missed follow-up | Due event without completion, or overdue follow-up appointment | Route to support |
| Emergency review SLA | Open emergency review older than configured SLA, default 5 minutes | Alert clinician |
| Urgent review SLA | Open urgent review older than configured SLA, default 15 minutes | Alert clinician |
| Service health | Two or more failures or an open circuit in the window | Alert operations |

SLA defaults are operational prototype values, not approved clinical policy. Set
`DAWKI_EMERGENCY_REVIEW_SLA_MINUTES`, `DAWKI_URGENT_REVIEW_SLA_MINUTES`, and
`DAWKI_INTAKE_ABANDONED_MINUTES` per tenant after accountable owners approve them.

## Service-level indicators

- Availability: successful downstream calls divided by successful plus failed calls.
- Latency: p95 latency of completed downstream calls.
- Journey completion: completed intake events divided by started intake events.
- Escalation SLA: acknowledged/resolved reviews updated inside the configured acknowledgement SLA.
- Audit coverage: successfully persisted audit events divided by completed evaluations.

`No data` is different from 100%. A degraded Java review or appointment source is shown explicitly and
must not be interpreted as an empty queue.

## Bounded actions

All actions require clinician/admin authorization, an active alert, an exact policy-matched action, and
a mandatory operator reason. The dispatcher creates a persisted `OPEN` action in the responsible internal
queue and records an append-only action event:

- `retry`: records a safe retry request without replaying a booking or clinical payload, preventing duplicates.
- `route_support`: records an internal support routing request.
- `alert_clinician`: records an internal clinical escalation alert.
- `alert_operations`: records an internal service-health alert.

External pager, ticketing, SMS, or email delivery is intentionally not assumed. Connect those destinations
only after tenant ownership and vendor privacy review are complete.

## Verification

```bash
npm run test:operations
npx tsc --noEmit
npx eslint src/services/operations src/app/api/operations src/components/operations
```

The smoke test injects PHI-free events, verifies booking, abandonment, follow-up, and service-health
detection, checks SLI calculation and authorization, records a bounded action, and removes its test events.

## Incident response

1. Confirm whether a source is healthy; never treat a degraded source as an empty queue.
2. Use the correlation ID to inspect the cross-service event timeline.
3. For an emergency SLA breach, contact the approved clinical escalation owner outside the platform.
4. For booking failures, confirm the appointment state before any manual retry to avoid duplicates.
5. Record the chosen action and reason in the operations panel.
6. Preserve audit and operational exports for the incident record; do not add PHI to operational notes.
