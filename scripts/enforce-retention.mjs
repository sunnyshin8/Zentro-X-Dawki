import { randomUUID } from 'node:crypto';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!connectionString) throw new Error('DATABASE_URL or POSTGRES_URL is required.');

const apply = process.argv.includes('--apply') && process.env.RETENTION_APPLY === 'true';
const policyVersion = 'dawki-retention-v1';
const periods = {
  operationalEvents: Number(process.env.RETENTION_OPERATIONAL_EVENT_DAYS || 90),
  completedActions: Number(process.env.RETENTION_OPERATIONAL_ACTION_DAYS || 365),
  completedPrivacyRequests: Number(process.env.RETENTION_PRIVACY_REQUEST_DAYS || 1095),
};

for (const [name, days] of Object.entries(periods)) {
  if (!Number.isInteger(days) || days < 1 || days > 3650) throw new Error(`Invalid retention period: ${name}`);
}

const pool = new pg.Pool({
  connectionString,
  ssl: process.env.NODE_ENV === 'production' || process.env.POSTGRES_SSL === 'true'
    ? { rejectUnauthorized: true }
    : undefined,
});

const targets = [
  { name: 'expiredOtps', table: 'auth_otps', where: 'expires_at < NOW()', values: [] },
  { name: 'expiredIdempotencyKeys', table: 'idempotency_keys', where: 'expires_at < NOW()', values: [] },
  { name: 'operationalEvents', table: 'operational_events', where: "occurred_at < NOW() - ($1 * INTERVAL '1 day')", values: [periods.operationalEvents] },
  { name: 'completedActions', table: 'operational_actions', where: "status <> 'OPEN' AND updated_at < NOW() - ($1 * INTERVAL '1 day')", values: [periods.completedActions] },
  { name: 'completedPrivacyRequests', table: 'privacy_requests', where: "status IN ('COMPLETED','PARTIALLY_COMPLETED','REJECTED') AND updated_at < NOW() - ($1 * INTERVAL '1 day')", values: [periods.completedPrivacyRequests] },
];

const client = await pool.connect();
try {
  await client.query('BEGIN');
  const result = {};
  for (const target of targets) {
    const query = apply
      ? `DELETE FROM ${target.table} WHERE ${target.where}`
      : `SELECT COUNT(*) AS count FROM ${target.table} WHERE ${target.where}`;
    const response = await client.query(query, target.values);
    result[target.name] = apply ? response.rowCount : Number(response.rows[0].count);
  }
  await client.query(
    'INSERT INTO retention_runs (id,mode,policy_version,result) VALUES ($1,$2,$3,$4::jsonb)',
    [randomUUID(), apply ? 'apply' : 'preview', policyVersion, JSON.stringify({ periods, affected: result })],
  );
  await client.query('COMMIT');
  console.log(JSON.stringify({ mode: apply ? 'apply' : 'preview', policyVersion, periods, affected: result }, null, 2));
  if (!apply) console.log('Preview only. To delete eligible records, rerun with RETENTION_APPLY=true and --apply after approval.');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
  await pool.end();
}
