CREATE TABLE IF NOT EXISTS health_documents (
  id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  owner_user_id UUID NOT NULL REFERENCES auth_users(id),
  document_type VARCHAR(40) NOT NULL CHECK (document_type IN (
    'prescription_current','prescription_historical','cbc_report','lipid_profile',
    'other_lab_report','discharge_summary','other_health_record'
  )),
  original_filename VARCHAR(160) NOT NULL,
  report_date DATE,
  mime_type VARCHAR(40) NOT NULL CHECK (mime_type IN ('application/pdf','image/jpeg','image/png')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  sha256 VARCHAR(64) NOT NULL,
  storage_key UUID NOT NULL UNIQUE,
  security_status VARCHAR(64) NOT NULL CHECK (security_status='signature_validated_not_malware_scanned'),
  status VARCHAR(24) NOT NULL CHECK (status IN ('pending_review','verified','rejected')),
  review_note VARCHAR(2000),
  reviewed_by UUID REFERENCES auth_users(id),
  reviewed_at TIMESTAMPTZ,
  consent_policy_version VARCHAR(80) NOT NULL,
  content BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS health_documents_owner_idx
  ON health_documents (tenant_id,owner_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS health_documents_review_idx
  ON health_documents (tenant_id,status,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS health_documents_owner_hash_idx
  ON health_documents (tenant_id,owner_user_id,sha256);
