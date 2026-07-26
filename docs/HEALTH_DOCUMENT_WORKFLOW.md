# Health-document upload and review

Status: private prototype workflow; production upload is disabled.

Patients can upload current or historical prescriptions, CBC reports, lipid profiles, other laboratory
reports, discharge summaries, and other health records from `/health-records`. Authorized clinicians use
`/clinician/health-records` to verify or reject the user-supplied category with a mandatory review note.

## Safety boundary

- Uploads never train the Dawki model, change fever rules, or alter patient-facing routing.
- Zentro does not run OCR, infer diagnoses, interpret results, or extract medication instructions.
- Only clinician-verified document categories contribute to dashboard counts.
- The original document remains the source of truth; the status is category verification, not a statement
  that every fact inside the document is clinically correct.
- Production upload fails closed until approved malware scanning, encrypted storage, backup, retention,
  recovery, and incident-response evidence are configured.

## Security and privacy controls

- authenticated upload and owner/tenant isolation;
- explicit `health_document_storage_and_review` consent with withdrawal blocking clinician access;
- PDF/JPEG/PNG allowlist, 10 MB limit, filename normalization, byte-signature/MIME/extension agreement;
- application-generated storage keys, exact-content duplicate refusal, SHA-256 integrity digest;
- content outside the web root in development and PostgreSQL `BYTEA` in the current database adapter;
- attachment-only authenticated download, `nosniff`, sandbox CSP, private/no-store caching;
- role-gated clinician queue, minimum review-note length, and audit events for upload, access, and review;
- privacy export includes document metadata and checksum but not hidden storage identifiers.

The implementation follows the main controls in the
[OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
Its metadata boundary is designed to map to FHIR R4
[`DocumentReference`](https://hl7.org/fhir/R4/documentreference.html); laboratory detail can later map to
[`DiagnosticReport`](https://hl7.org/fhir/R4/diagnosticreport.html) and referenced `Observation` resources.
ABDM describes manual scanned-record upload and consent-controlled sharing, while warning that generated
summaries can have limited accuracy; Dawki therefore keeps extraction disabled in this phase.

## Next production slice

1. Connect a contracted, approved malware scanning/CDR service and encrypted object storage.
2. Add rescan, quarantine release, deletion/legal-hold, backup and restore evidence.
3. Add FHIR `DocumentReference`, `DiagnosticReport`, `Observation`, and Provenance export/import profiles.
4. If structured extraction is added, retain field-level source coordinates, units, confidence, corrections,
   clinician verification, model/version provenance, and a strict prohibition on autonomous interpretation.

