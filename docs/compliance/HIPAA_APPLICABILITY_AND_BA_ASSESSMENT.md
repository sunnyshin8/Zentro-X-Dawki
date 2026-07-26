# HIPAA applicability and business-associate assessment

Status: completed engineering assessment; US deployment prohibited pending qualified US counsel and signed agreements.

This is a scoped product assessment, not legal advice or a certification. HHS states that HIPAA applies
to covered entities and business associates, and that a covered entity using a business associate must
have a written business-associate contract. HHS also explains that merely selling software does not create
a business-associate relationship when the vendor has no access to PHI.

## Zentro/Dawki assessment

| Question | Current answer | Consequence |
| --- | --- | --- |
| Is Zentro itself a health plan, clearinghouse, or covered provider? | Not established. The product company is presently a software vendor. | A deploying clinic must determine its own covered-entity status. |
| Will Zentro create, receive, maintain, or transmit identifiable health information for a US covered entity? | Yes in the intended hosted clinic deployment: intake, appointments, clinician review, telehealth, consent, and audit data are processed. | Treat Zentro as a likely business associate for planning and contracting. |
| Is Zentro only delivering software with no access to PHI? | No for the intended hosted/SaaS architecture. A separately assessed customer-hosted deployment might differ. | The software-vendor exception must not be assumed. |
| Will subcontractors handle ePHI? | Potentially hosting, email, AI, messaging, storage, observability, and telehealth vendors. None is currently approved for PHI. | No ePHI may be sent until each required downstream agreement and control review is complete. |
| Is a BAA signed with a US customer or relevant subcontractor? | No evidence in this repository. | Hard US go-live blocker. |

## Required decision and contract record before US use

The accountable legal/privacy owner must record the customer legal entity, covered-entity determination,
Zentro contracting entity, exact services and data flows, designated-record-set responsibilities,
permitted uses/disclosures, safeguards, incident and breach timing, individual-rights assistance,
subcontractor obligations, return/destruction terms, audit cooperation, and signed BAA locations.

## Release decision

`NO-GO` for US real-patient/ePHI deployment until:

1. qualified US counsel signs the applicability determination;
2. customer and required subcontractor BAAs are executed;
3. the Security Rule risk analysis and control evidence are approved;
4. breach, access, amendment, accounting, retention, backup, recovery, and termination procedures are exercised;
5. all public claims use the scoped language in `VERIFIED_CLAIMS_POLICY.md`.

References: HHS Covered Entities and Business Associates; HHS Business Associates guidance; HHS Breach
Notification Rule. Re-assess when deployment model, customer, data flows, vendors, or jurisdiction changes.
