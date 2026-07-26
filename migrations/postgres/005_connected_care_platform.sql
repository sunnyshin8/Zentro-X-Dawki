CREATE TABLE IF NOT EXISTS care_delegations (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  owner_user_id UUID NOT NULL REFERENCES auth_users(id),
  delegate_user_id UUID REFERENCES auth_users(id),
  invited_email VARCHAR(254) NOT NULL,
  relationship VARCHAR(80) NOT NULL,
  permissions JSONB NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (status IN ('pending','active','revoked','declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS care_delegations_owner_idx ON care_delegations (tenant_id, owner_user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS care_delegations_invitee_idx ON care_delegations (tenant_id, invited_email, status);

CREATE TABLE IF NOT EXISTS reminder_jobs (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  user_id UUID NOT NULL REFERENCES auth_users(id),
  channel VARCHAR(24) NOT NULL CHECK (channel IN ('email','sms','whatsapp')),
  template_id VARCHAR(80) NOT NULL,
  resource_ref VARCHAR(160),
  scheduled_for TIMESTAMPTZ NOT NULL,
  status VARCHAR(32) NOT NULL CHECK (status IN ('queued','cancelled','delivered','blocked_consent','blocked_vendor','failed')),
  policy_version VARCHAR(80) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS reminder_jobs_user_idx ON reminder_jobs (tenant_id, user_id, scheduled_for DESC);

CREATE TABLE IF NOT EXISTS governance_artifacts (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  artifact_key VARCHAR(160) NOT NULL,
  artifact_type VARCHAR(24) NOT NULL CHECK (artifact_type IN ('model','protocol')),
  version VARCHAR(80) NOT NULL,
  status VARCHAR(24) NOT NULL CHECK (status IN ('draft','shadow','approved','active','paused','retired','rolled_back')),
  checksum VARCHAR(64) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID NOT NULL REFERENCES auth_users(id),
  approved_by UUID REFERENCES auth_users(id),
  approved_at TIMESTAMPTZ,
  supersedes_id UUID REFERENCES governance_artifacts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, artifact_key, version)
);
CREATE INDEX IF NOT EXISTS governance_artifacts_key_idx ON governance_artifacts (tenant_id, artifact_key, updated_at DESC);

CREATE TABLE IF NOT EXISTS governance_drift_reports (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  artifact_id UUID NOT NULL REFERENCES governance_artifacts(id),
  metric VARCHAR(100) NOT NULL,
  baseline_value DOUBLE PRECISION NOT NULL,
  current_value DOUBLE PRECISION NOT NULL,
  threshold DOUBLE PRECISION NOT NULL,
  breached BOOLEAN NOT NULL,
  recorded_by UUID NOT NULL REFERENCES auth_users(id),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
