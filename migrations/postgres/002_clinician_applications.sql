CREATE TABLE IF NOT EXISTS clinician_applications (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    email VARCHAR(254) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    mobile VARCHAR(20) NOT NULL,
    professional_role VARCHAR(30) NOT NULL CHECK (professional_role IN ('doctor', 'clinician')),
    specialty VARCHAR(120) NOT NULL,
    registration_number VARCHAR(100) NOT NULL,
    institution VARCHAR(180) NOT NULL,
    years_experience INTEGER NOT NULL CHECK (years_experience BETWEEN 0 AND 60),
    status VARCHAR(40) NOT NULL DEFAULT 'EMAIL_VERIFICATION_PENDING'
        CHECK (status IN ('EMAIL_VERIFICATION_PENDING', 'PENDING_REVIEW', 'APPROVED', 'REJECTED')),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, email)
);

CREATE INDEX IF NOT EXISTS clinician_applications_status_idx
    ON clinician_applications (tenant_id, status, submitted_at);
