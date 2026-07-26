CREATE TABLE IF NOT EXISTS operational_events (
  id UUID PRIMARY KEY,
  schema_version VARCHAR(16) NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  tenant_id VARCHAR(128) NOT NULL,
  service VARCHAR(128) NOT NULL,
  workflow VARCHAR(128),
  outcome VARCHAR(32) NOT NULL,
  correlation_id VARCHAR(128) NOT NULL,
  trace_id VARCHAR(64) NOT NULL,
  span_id VARCHAR(32) NOT NULL,
  parent_span_id VARCHAR(32),
  subject_ref VARCHAR(160),
  attempt INTEGER,
  latency_ms INTEGER,
  error_code VARCHAR(128),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS operational_events_tenant_time_idx
  ON operational_events (tenant_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS operational_events_correlation_idx
  ON operational_events (correlation_id, occurred_at);
CREATE INDEX IF NOT EXISTS operational_events_type_time_idx
  ON operational_events (event_type, occurred_at DESC);

CREATE TABLE IF NOT EXISTS operational_actions (
  id UUID PRIMARY KEY,
  tenant_id VARCHAR(128) NOT NULL,
  alert_id VARCHAR(64) NOT NULL,
  action_type VARCHAR(40) NOT NULL,
  destination_queue VARCHAR(40) NOT NULL,
  status VARCHAR(24) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  actor_id VARCHAR(128) NOT NULL,
  correlation_id VARCHAR(128) NOT NULL,
  subject_ref VARCHAR(160),
  policy_version VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS operational_actions_tenant_queue_idx
  ON operational_actions (tenant_id, destination_queue, status, created_at DESC);
