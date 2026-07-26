CREATE TABLE IF NOT EXISTS tenants (
    id UUID PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO tenants (id, slug, name)
VALUES ('00000000-0000-4000-8000-000000000001', 'zentro-consumer', 'Zentro Consumer')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS auth_users (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    full_name VARCHAR(100) NOT NULL,
    mobile VARCHAR(20) NOT NULL,
    email VARCHAR(254) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'patient' CHECK (role IN ('patient', 'guardian', 'clinician', 'support', 'admin')),
    password_hash VARCHAR(256) NOT NULL,
    password_salt VARCHAR(64) NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    session_version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, email)
);

CREATE INDEX IF NOT EXISTS auth_users_email_idx ON auth_users (email);

CREATE TABLE IF NOT EXISTS auth_otps (
    email VARCHAR(254) NOT NULL,
    purpose VARCHAR(20) NOT NULL CHECK (purpose IN ('signup', 'reset')),
    otp_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (email, purpose)
);

CREATE TABLE IF NOT EXISTS consent_records (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    user_id UUID NOT NULL REFERENCES auth_users(id),
    purpose VARCHAR(80) NOT NULL,
    policy_version VARCHAR(80) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('granted', 'withdrawn')),
    correlation_id UUID,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS consent_user_purpose_idx
    ON consent_records (tenant_id, user_id, purpose, occurred_at DESC);

CREATE TABLE IF NOT EXISTS dawki_journeys (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    user_id UUID NOT NULL REFERENCES auth_users(id),
    workflow VARCHAR(80) NOT NULL,
    state VARCHAR(50) NOT NULL,
    risk VARCHAR(30),
    ruleset_version VARCHAR(100),
    correlation_id UUID NOT NULL,
    context JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS dawki_journeys_user_idx ON dawki_journeys (tenant_id, user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS dawki_journeys_correlation_idx ON dawki_journeys (correlation_id);

CREATE TABLE IF NOT EXISTS journey_events (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    journey_id UUID NOT NULL REFERENCES dawki_journeys(id),
    event_type VARCHAR(100) NOT NULL,
    correlation_id UUID NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS journey_events_journey_idx ON journey_events (journey_id, occurred_at);

CREATE TABLE IF NOT EXISTS idempotency_keys (
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    idempotency_key VARCHAR(160) NOT NULL,
    operation VARCHAR(100) NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    response_status INTEGER,
    response_body JSONB,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, idempotency_key, operation)
);
