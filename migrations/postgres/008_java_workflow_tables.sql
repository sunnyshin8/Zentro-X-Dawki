CREATE TABLE IF NOT EXISTS appointments (
    appointment_id VARCHAR(64) PRIMARY KEY,
    patient_id VARCHAR(64) NOT NULL,
    patient_name VARCHAR(255) NOT NULL,
    patient_age INTEGER,
    patient_gender VARCHAR(32),
    patient_city VARCHAR(255),
    fever_active BOOLEAN,
    fever_type VARCHAR(255),
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    type VARCHAR(255) NOT NULL,
    status VARCHAR(32) NOT NULL,
    clinician VARCHAR(255) NOT NULL,
    department VARCHAR(255),
    location VARCHAR(255),
    notes VARCHAR(2000),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS appointments_patient_time_idx
    ON appointments (patient_id, appointment_date DESC, appointment_time DESC);
CREATE INDEX IF NOT EXISTS appointments_status_time_idx
    ON appointments (status, appointment_date, appointment_time);

CREATE TABLE IF NOT EXISTS audit_events (
    id VARCHAR(64) PRIMARY KEY,
    event_type VARCHAR(255) NOT NULL,
    actor_id VARCHAR(255),
    actor_role VARCHAR(255),
    action VARCHAR(255) NOT NULL,
    resource_type VARCHAR(255),
    resource_id VARCHAR(255),
    outcome VARCHAR(255) NOT NULL,
    correlation_id VARCHAR(255),
    metadata VARCHAR(4000),
    created_at TIMESTAMPTZ NOT NULL,
    previous_hash VARCHAR(64),
    event_hash VARCHAR(64) UNIQUE
);

CREATE INDEX IF NOT EXISTS audit_events_created_idx
    ON audit_events (created_at);
CREATE INDEX IF NOT EXISTS audit_events_correlation_idx
    ON audit_events (correlation_id, created_at);

CREATE TABLE IF NOT EXISTS telehealth_verifications (
    verification_id VARCHAR(64) PRIMARY KEY,
    journey_id VARCHAR(64) NOT NULL UNIQUE,
    correlation_id VARCHAR(64) NOT NULL,
    patient_id VARCHAR(128) NOT NULL,
    risk VARCHAR(24) NOT NULL,
    ruleset_version VARCHAR(128) NOT NULL,
    clinical_review_id VARCHAR(64),
    room_name VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL,
    clinician_id VARCHAR(128),
    verification_notes VARCHAR(2000),
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS telehealth_verifications_patient_idx
    ON telehealth_verifications (patient_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS telehealth_verifications_status_idx
    ON telehealth_verifications (status, updated_at);

