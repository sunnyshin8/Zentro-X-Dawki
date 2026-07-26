CREATE TABLE IF NOT EXISTS clinical_reviews (
    review_id VARCHAR(64) PRIMARY KEY,
    journey_id VARCHAR(64) NOT NULL UNIQUE,
    correlation_id VARCHAR(64) NOT NULL,
    patient_id VARCHAR(128) NOT NULL,
    priority VARCHAR(24) NOT NULL,
    status VARCHAR(24) NOT NULL,
    reason VARCHAR(1000) NOT NULL,
    ruleset_version VARCHAR(128) NOT NULL,
    assigned_to VARCHAR(128),
    resolution VARCHAR(2000),
    metadata VARCHAR(4000),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE clinical_reviews
    ADD COLUMN IF NOT EXISTS original_recommendation VARCHAR(2000),
    ADD COLUMN IF NOT EXISTS override_recommendation VARCHAR(2000),
    ADD COLUMN IF NOT EXISTS override_reason VARCHAR(2000);

UPDATE clinical_reviews
SET original_recommendation = '{"legacy_record":true,"recommendation":"not captured before migration 006"}'
WHERE original_recommendation IS NULL;

ALTER TABLE clinical_reviews
    ALTER COLUMN original_recommendation SET NOT NULL;

ALTER TABLE clinical_reviews
    ADD CONSTRAINT clinical_review_override_pair_check
    CHECK ((override_recommendation IS NULL AND override_reason IS NULL)
        OR (override_recommendation IS NOT NULL AND length(trim(override_reason)) >= 10));
