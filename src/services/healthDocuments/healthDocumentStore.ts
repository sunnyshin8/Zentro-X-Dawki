import 'server-only';

import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';

export const healthDocumentTypes = [
  'prescription_current',
  'prescription_historical',
  'cbc_report',
  'lipid_profile',
  'other_lab_report',
  'discharge_summary',
  'other_health_record',
] as const;
export type HealthDocumentType = typeof healthDocumentTypes[number];
export type HealthDocumentStatus = 'pending_review' | 'verified' | 'rejected';

export interface HealthDocumentRecord {
  id: string;
  tenantId: string;
  ownerUserId: string;
  documentType: HealthDocumentType;
  originalFilename: string;
  reportDate?: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  sizeBytes: number;
  sha256: string;
  storageKey: string;
  securityStatus: 'signature_validated_not_malware_scanned';
  status: HealthDocumentStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  consentPolicyVersion: string;
  createdAt: string;
  updatedAt: string;
}

export function healthDocumentView(record: HealthDocumentRecord, includeOwner = false) {
  return {
    id: record.id, ...(includeOwner ? { ownerUserId: record.ownerUserId } : {}),
    documentType: record.documentType, originalFilename: record.originalFilename, reportDate: record.reportDate,
    mimeType: record.mimeType, sizeBytes: record.sizeBytes, securityStatus: record.securityStatus,
    status: record.status, reviewNote: record.reviewNote, reviewedAt: record.reviewedAt,
    consentPolicyVersion: record.consentPolicyVersion, createdAt: record.createdAt, updatedAt: record.updatedAt,
  };
}

const root = path.join(process.cwd(), 'data', 'health-documents');
const indexFile = path.join(root, 'index.json');
const blobsDirectory = path.join(root, 'blobs');
let queue: Promise<unknown> = Promise.resolve();

function fromRow(row: Record<string, unknown>): HealthDocumentRecord {
  return {
    id: String(row.id), tenantId: String(row.tenant_id), ownerUserId: String(row.owner_user_id),
    documentType: String(row.document_type) as HealthDocumentType,
    originalFilename: String(row.original_filename), reportDate: row.report_date ? String(row.report_date) : undefined,
    mimeType: String(row.mime_type) as HealthDocumentRecord['mimeType'], sizeBytes: Number(row.size_bytes),
    sha256: String(row.sha256), storageKey: String(row.storage_key),
    securityStatus: 'signature_validated_not_malware_scanned', status: String(row.status) as HealthDocumentStatus,
    reviewNote: row.review_note ? String(row.review_note) : undefined,
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : undefined,
    reviewedAt: row.reviewed_at ? new Date(String(row.reviewed_at)).toISOString() : undefined,
    consentPolicyVersion: String(row.consent_policy_version),
    createdAt: new Date(String(row.created_at)).toISOString(), updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

async function readLocal(): Promise<HealthDocumentRecord[]> {
  try { return JSON.parse(await readFile(indexFile, 'utf8')) as HealthDocumentRecord[]; }
  catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return [];
    throw error;
  }
}

async function mutateLocal<T>(operation: (records: HealthDocumentRecord[]) => T | Promise<T>) {
  const run = queue.then(async () => {
    const records = await readLocal();
    const result = await operation(records);
    await mkdir(root, { recursive: true });
    const temporary = `${indexFile}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(records, null, 2), { mode: 0o600 });
    await rename(temporary, indexFile);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function createHealthDocument(input: {
  tenantId: string; ownerUserId: string; documentType: HealthDocumentType; originalFilename: string;
  reportDate?: string; mimeType: HealthDocumentRecord['mimeType']; content: Buffer; consentPolicyVersion: string;
}) {
  const now = new Date().toISOString();
  const record: HealthDocumentRecord = {
    id: randomUUID(), tenantId: input.tenantId, ownerUserId: input.ownerUserId,
    documentType: input.documentType, originalFilename: input.originalFilename,
    reportDate: input.reportDate, mimeType: input.mimeType, sizeBytes: input.content.length,
    sha256: createHash('sha256').update(input.content).digest('hex'), storageKey: randomUUID(),
    securityStatus: 'signature_validated_not_malware_scanned', status: 'pending_review',
    consentPolicyVersion: input.consentPolicyVersion, createdAt: now, updatedAt: now,
  };
  if (postgresConfigured()) {
    const duplicate = await postgresPool().query(`SELECT 1 FROM health_documents
      WHERE tenant_id=$1 AND owner_user_id=$2 AND sha256=$3 LIMIT 1`, [record.tenantId, record.ownerUserId, record.sha256]);
    if (duplicate.rowCount) throw new Error('duplicate_document');
    await postgresPool().query(`INSERT INTO health_documents
      (id,tenant_id,owner_user_id,document_type,original_filename,report_date,mime_type,size_bytes,sha256,
       storage_key,security_status,status,consent_policy_version,content,created_at,updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$15)`,
    [record.id, record.tenantId, record.ownerUserId, record.documentType, record.originalFilename,
      record.reportDate || null, record.mimeType, record.sizeBytes, record.sha256, record.storageKey,
      record.securityStatus, record.status, record.consentPolicyVersion, input.content, now]);
    return record;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for health-document persistence.');
  await mkdir(blobsDirectory, { recursive: true });
  const blobPath = path.join(blobsDirectory, `${record.storageKey}.bin`);
  await writeFile(blobPath, input.content, { mode: 0o600, flag: 'wx' });
  try { return await mutateLocal((records) => {
    if (records.some((item) => item.tenantId === record.tenantId && item.ownerUserId === record.ownerUserId
      && item.sha256 === record.sha256)) throw new Error('duplicate_document');
    records.push(record); return record;
  }); }
  catch (error) { await unlink(blobPath).catch(() => undefined); throw error; }
}

export async function listOwnerHealthDocuments(tenantId: string, ownerUserId: string) {
  if (postgresConfigured()) {
    const result = await postgresPool().query(`SELECT * FROM health_documents
      WHERE tenant_id=$1 AND owner_user_id=$2 ORDER BY created_at DESC`, [tenantId, ownerUserId]);
    return result.rows.map(fromRow);
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for health-document persistence.');
  return (await readLocal()).filter((record) => record.tenantId === tenantId && record.ownerUserId === ownerUserId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function listTenantHealthDocuments(tenantId: string, status: HealthDocumentStatus | 'all' = 'pending_review') {
  if (postgresConfigured()) {
    const values: unknown[] = [tenantId];
    const statusClause = status === 'all' ? '' : 'AND status=$2';
    if (status !== 'all') values.push(status);
    const result = await postgresPool().query(`SELECT * FROM health_documents
      WHERE tenant_id=$1 ${statusClause} ORDER BY created_at DESC LIMIT 200`, values);
    return result.rows.map(fromRow);
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for health-document persistence.');
  return (await readLocal()).filter((record) => record.tenantId === tenantId && (status === 'all' || record.status === status))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 200);
}

export async function reviewHealthDocument(input: {
  tenantId: string; id: string; reviewerId: string; status: 'verified' | 'rejected'; reviewNote: string;
}) {
  const now = new Date().toISOString();
  if (postgresConfigured()) {
    const result = await postgresPool().query(`UPDATE health_documents SET status=$1,review_note=$2,
      reviewed_by=$3,reviewed_at=$4,updated_at=$4 WHERE id=$5 AND tenant_id=$6 AND status='pending_review' RETURNING *`,
    [input.status, input.reviewNote, input.reviewerId, now, input.id, input.tenantId]);
    if (!result.rows[0]) throw new Error('not_found_or_already_reviewed');
    return fromRow(result.rows[0]);
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for health-document persistence.');
  return mutateLocal((records) => {
    const record = records.find((item) => item.id === input.id && item.tenantId === input.tenantId);
    if (!record || record.status !== 'pending_review') throw new Error('not_found_or_already_reviewed');
    Object.assign(record, { status: input.status, reviewNote: input.reviewNote, reviewedBy: input.reviewerId,
      reviewedAt: now, updatedAt: now });
    return record;
  });
}

export async function readHealthDocumentContent(tenantId: string, id: string) {
  if (postgresConfigured()) {
    const result = await postgresPool().query('SELECT *,content FROM health_documents WHERE tenant_id=$1 AND id=$2', [tenantId, id]);
    if (!result.rows[0]) return null;
    return { record: fromRow(result.rows[0]), content: Buffer.from(result.rows[0].content) };
  }
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL is required for health-document persistence.');
  const record = (await readLocal()).find((item) => item.tenantId === tenantId && item.id === id);
  if (!record) return null;
  return { record, content: await readFile(path.join(blobsDirectory, `${record.storageKey}.bin`)) };
}

export function verifiedDocumentStats(records: HealthDocumentRecord[]) {
  const verified = records.filter((record) => record.status === 'verified');
  return {
    total: records.length, pendingReview: records.filter((record) => record.status === 'pending_review').length,
    verified: verified.length,
    currentPrescriptions: verified.filter((record) => record.documentType === 'prescription_current').length,
    historicalPrescriptions: verified.filter((record) => record.documentType === 'prescription_historical').length,
    cbcReports: verified.filter((record) => record.documentType === 'cbc_report').length,
    lipidProfiles: verified.filter((record) => record.documentType === 'lipid_profile').length,
    otherLabReports: verified.filter((record) => record.documentType === 'other_lab_report').length,
  };
}
