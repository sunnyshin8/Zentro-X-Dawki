CREATE TABLE IF NOT EXISTS privacy_requests (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  user_id UUID NOT NULL REFERENCES auth_users(id),
  request_type VARCHAR(24) NOT NULL CHECK (request_type IN ('access', 'correction', 'erasure')),
  status VARCHAR(40) NOT NULL CHECK (status IN (
    'RECEIVED', 'PENDING_IDENTITY_VERIFICATION', 'IN_REVIEW', 'COMPLETED', 'PARTIALLY_COMPLETED', 'REJECTED'
  )),
  policy_version VARCHAR(80) NOT NULL,
  due_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  decision_reason_code VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS privacy_requests_user_time_idx
  ON privacy_requests (tenant_id, user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS privacy_requests_due_idx
  ON privacy_requests (status, due_at);

CREATE TABLE IF NOT EXISTS retention_runs (
  id UUID PRIMARY KEY,
  mode VARCHAR(16) NOT NULL CHECK (mode IN ('preview', 'apply')),
  policy_version VARCHAR(80) NOT NULL,
  result JSONB NOT NULL,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
