# Dawki clinical governance

This directory is the review and release boundary for patient-facing clinical workflow logic. Files
under `protocols/` are immutable snapshots of implemented behavior. Files under `approvals/` record
human review; an empty reviewer or a status other than `approved` is a release block, not an approval.

The current fever protocol is an engineering prototype. It must remain in shadow/prototype use until:

1. an accountable clinical safety owner is named;
2. qualified clinicians review every rule, threshold, message, and escalation path;
3. false-negative and false-positive limits are approved against representative evaluation data;
4. external validation, prospective silent evaluation, regulatory assessment, and final sign-off are complete.

The proposed release gates in `release-gates/fever-safety-v1.json` are conservative engineering
defaults. They do not become clinically acceptable thresholds until the named clinical owner signs them.

