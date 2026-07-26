import 'server-only';

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { postgresConfigured, postgresPool } from '@/services/infrastructure/postgres';

const DEFAULT_TENANT_ID = '00000000-0000-4000-8000-000000000001';

export type ClinicianApplicationStatus = 'EMAIL_VERIFICATION_PENDING' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface ClinicianApplication {
  id: string;
  tenantId: string;
  email: string;
  fullName: string;
  mobile: string;
  professionalRole: 'doctor' | 'clinician';
  specialty: string;
  registrationNumber: string;
  institution: string;
  yearsExperience: number;
  status: ClinicianApplicationStatus;
  submittedAt: string;
  updatedAt: string;
}

type ApplicationInput = Pick<ClinicianApplication,
  'email' | 'fullName' | 'mobile' | 'professionalRole' | 'specialty' | 'registrationNumber' | 'institution' | 'yearsExperience'>;

const directory = path.join(process.cwd(), 'data', 'auth');
const file = path.join(directory, 'clinician-applications.json');
let mutationQueue: Promise<unknown> = Promise.resolve();

async function readApplications(): Promise<ClinicianApplication[]> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as ClinicianApplication[];
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeApplications(applications: ClinicianApplication[]) {
  await mkdir(directory, { recursive: true });
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(applications, null, 2), { mode: 0o600 });
  await rename(temporary, file);
}

async function mutate<T>(operation: (applications: ClinicianApplication[]) => T | Promise<T>) {
  const run = mutationQueue.then(async () => {
    const applications = await readApplications();
    const result = await operation(applications);
    await writeApplications(applications);
    return result;
  });
  mutationQueue = run.catch(() => undefined);
  return run;
}

export async function saveClinicianApplication(input: ApplicationInput) {
  const normalized = { ...input, email: input.email.trim().toLowerCase() };
  if (postgresConfigured()) {
    const result = await postgresPool().query(`INSERT INTO clinician_applications
      (id,tenant_id,email,full_name,mobile,professional_role,specialty,registration_number,institution,years_experience,status)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'EMAIL_VERIFICATION_PENDING')
      ON CONFLICT (tenant_id,email) DO UPDATE SET
        full_name=EXCLUDED.full_name,mobile=EXCLUDED.mobile,professional_role=EXCLUDED.professional_role,
        specialty=EXCLUDED.specialty,registration_number=EXCLUDED.registration_number,institution=EXCLUDED.institution,
        years_experience=EXCLUDED.years_experience,status='EMAIL_VERIFICATION_PENDING',updated_at=NOW()
      RETURNING *`, [randomUUID(), DEFAULT_TENANT_ID, normalized.email, input.fullName.trim(), input.mobile.trim(), input.professionalRole,
      input.specialty.trim(), input.registrationNumber.trim(), input.institution.trim(), input.yearsExperience]);
    return applicationFromRow(result.rows[0]);
  }
  requireProductionPostgres();
  return mutate((applications) => {
    const now = new Date().toISOString();
    const existing = applications.find((application) => application.email === normalized.email);
    if (existing) {
      Object.assign(existing, normalized, { status: 'EMAIL_VERIFICATION_PENDING' as const, updatedAt: now });
      return existing;
    }
    const application: ClinicianApplication = {
      id: randomUUID(),
      tenantId: DEFAULT_TENANT_ID,
      ...normalized,
      status: 'EMAIL_VERIFICATION_PENDING',
      submittedAt: now,
      updatedAt: now,
    };
    applications.push(application);
    return application;
  });
}

export async function markClinicianApplicationEmailVerified(email: string) {
  const normalized = email.trim().toLowerCase();
  if (postgresConfigured()) {
    await postgresPool().query(`UPDATE clinician_applications SET status='PENDING_REVIEW',updated_at=NOW()
      WHERE email=$1 AND status='EMAIL_VERIFICATION_PENDING'`, [normalized]);
    return;
  }
  requireProductionPostgres();
  await mutate((applications) => {
    const application = applications.find((candidate) => candidate.email === normalized);
    if (application?.status === 'EMAIL_VERIFICATION_PENDING') {
      application.status = 'PENDING_REVIEW';
      application.updatedAt = new Date().toISOString();
    }
  });
}

function requireProductionPostgres() {
  if (process.env.NODE_ENV === 'production') throw new Error('PostgreSQL must be configured in production.');
}

function applicationFromRow(row: Record<string, unknown>): ClinicianApplication {
  return {
    id: String(row.id),
    tenantId: String(row.tenant_id),
    email: String(row.email),
    fullName: String(row.full_name),
    mobile: String(row.mobile),
    professionalRole: row.professional_role as 'doctor' | 'clinician',
    specialty: String(row.specialty),
    registrationNumber: String(row.registration_number),
    institution: String(row.institution),
    yearsExperience: Number(row.years_experience),
    status: row.status as ClinicianApplicationStatus,
    submittedAt: new Date(String(row.submitted_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}
