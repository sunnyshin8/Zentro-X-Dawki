# Connected-care integration boundary

Zentro exposes a deliberately small HL7 FHIR R4 (4.0.1) boundary. `GET /api/fhir/metadata`
publishes the exact supported behavior. Authenticated users can read their own minimized
`Patient` resource, search their own `Consent` records, and search only the `RelatedPerson`
delegations they own or were invited to. An active `care_navigation_view` delegation permits
the delegate to read the owner's minimized Patient resource; no other record access is implied.

The EHR/EMR, laboratory, and telehealth adapters accept only allow-listed FHIR resources in
bounded Bundles. They use server-side bearer tokens, timeouts, circuit breakers, correlation
IDs, PHI-safe operational logs, and HTTPS enforcement in production. They fail closed unless
the corresponding `*_INTEGRATION_APPROVED=true`, URL, and secret are all present.

## Activation checklist per partner

1. Complete privacy, security, permitted-use, retention, and incident-response review.
2. Obtain a vendor sandbox and document its FHIR profiles and terminology mappings.
3. Store the credential in mounted or managed secret storage; never use a public variable.
4. Configure an HTTPS URL and approval flag, then inspect `/api/integrations/status?probe=true`.
5. Run contract, patient-matching, consent, idempotency, negative authorization, and rollback tests.
6. Approve the exact resource flows before enabling production traffic.

The adapter code is complete; a real vendor is not considered connected until these gates pass.
