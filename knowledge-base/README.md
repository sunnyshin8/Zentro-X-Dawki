# Dawki medication knowledge base

This directory is the governed source for medication **information** used by Dawki. It is not a
prescribing system and must not be used to select a medicine, calculate a dose, or make a treatment
decision for a patient.

## Publishing boundary

Records move through `draft -> in_review -> approved -> retired`.

- Only `approved` records that are inside their review window may be retrieved at runtime.
- Approval requires a named clinical reviewer, review date, expiry date, protocol version, and at
  least one authoritative source.
- Draft and in-review records are never shown to patients, even when they match a search.
- Patient-specific dose, frequency, duration, or medicine-selection rules are prohibited here.
- Product labels, national formularies, and regulator publications are acceptable primary sources.
  Blogs, generated text, uploaded spreadsheets, and search snippets are not authoritative sources.
- Brand names are aliases only. Knowledge is keyed by generic ingredient and jurisdiction.

## Record lifecycle

1. A content editor creates or updates a JSON record in `medications/` as `draft`.
2. `python3 knowledge-base/scripts/validate.py` validates structure and safety constraints.
3. A qualified clinician checks every claim against the linked source and changes the record to
   `in_review`.
4. A separately accountable clinical safety owner records approval metadata and changes the status
   to `approved`.
5. CI runs validation and tests before publishing an immutable version.
6. Expired or superseded records stop being retrievable automatically and are reviewed or retired.

The included paracetamol record is deliberately a draft. It demonstrates the schema but will not be
returned by the runtime repository until a clinical owner approves it.

## Deployment ownership

Each clinic or hospital purchasing Dawki supplies its qualified reviewers and accountable clinical
safety owner. Approvals must be tenant-scoped: one organisation's approval does not publish a record
for another organisation or jurisdiction. A user-facing disclaimer communicates the product boundary
but never changes a record's approval state.
