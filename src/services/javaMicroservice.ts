import 'server-only';

import { reliableFetch } from '@/services/reliableFetch';

const JAVA_SERVICE_URL = process.env.JAVA_SERVICE_URL || 'http://localhost:8081';
const DEFAULT_TIMEOUT_MS = Number(process.env.JAVA_SERVICE_TIMEOUT_MS || 2500);

export interface JavaAppointment {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  patientCity: string;
  feverStatus: {
    hasActiveFever: boolean;
    feverType?: string;
  };
  date: string;
  time: string;
  type: string;
  status: string;
  clinician: string;
  department?: string;
  location?: string;
  notes?: string;
}

export interface JavaAppointmentPayload {
  appointmentId?: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  patientGender?: string;
  patientCity?: string;
  feverActive?: boolean;
  feverType?: string;
  date: string;
  time: string;
  type?: string;
  status?: string;
  clinician: string;
  department?: string;
  location?: string;
  notes?: string;
  actorId?: string;
}

export interface JavaAuditEventPayload {
  eventType: string;
  actorId?: string;
  actorRole?: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  outcome?: string;
  correlationId?: string;
  metadata?: string;
}

export interface JavaClinicalReviewPayload {
  journeyId: string;
  correlationId: string;
  patientId: string;
  priority: 'URGENT' | 'EMERGENCY';
  reason: string;
  rulesetVersion: string;
  originalRecommendation: string;
  metadata?: string;
  actorId?: string;
}

export interface JavaClinicalReview {
  reviewId: string;
  journeyId: string;
  correlationId: string;
  patientId: string;
  priority: 'URGENT' | 'EMERGENCY';
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  reason: string;
  rulesetVersion: string;
  assignedTo?: string;
  resolution?: string;
  originalRecommendation: string;
  overrideRecommendation?: string;
  overrideReason?: string;
  metadata?: string;
  createdAt: string;
  updatedAt: string;
}

export type TelehealthVerificationStatus =
  | 'REQUESTED'
  | 'IN_CONSULTATION'
  | 'VERIFIED'
  | 'NEEDS_FOLLOW_UP';

export interface JavaTelehealthVerification {
  verificationId: string;
  journeyId: string;
  correlationId: string;
  patientId: string;
  risk: string;
  rulesetVersion: string;
  clinicalReviewId?: string;
  roomName: string;
  status: TelehealthVerificationStatus;
  clinicianId?: string;
  verificationNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface JavaTelehealthVerificationPayload {
  journeyId: string;
  correlationId: string;
  patientId: string;
  risk: string;
  rulesetVersion: string;
  clinicalReviewId?: string;
  roomName: string;
  actorId?: string;
}

async function javaFetch(path: string, init: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const method = init.method || 'GET';
  return reliableFetch(`${JAVA_SERVICE_URL}${path}`, {
    service: 'java-workflow',
    timeoutMs,
    retries: method === 'GET' ? 1 : 0,
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

export async function fetchJavaAppointments(filter: string, limit: number) {
  const params = new URLSearchParams({ filter, limit: String(limit) });
  const response = await javaFetch(`/api/appointments?${params.toString()}`, { method: 'GET' });

  if (!response.ok) {
    throw new Error(`Java appointment service returned ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

export async function createJavaAppointment(payload: JavaAppointmentPayload) {
  const response = await javaFetch('/api/appointments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Java appointment service returned ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

export async function cancelJavaAppointment(appointmentId: string, reason?: string, actorId?: string) {
  const response = await javaFetch(`/api/appointments/${encodeURIComponent(appointmentId)}/cancel`, {
    method: 'PATCH',
    body: JSON.stringify({ reason, actorId }),
  });

  if (!response.ok) {
    throw new Error(`Java appointment service returned ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

export async function postAuditEvent(payload: JavaAuditEventPayload) {
  const response = await javaFetch('/api/audit/events', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, 1500);

  if (!response.ok) {
    throw new Error(`Java audit service returned ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

export function auditEvent(payload: JavaAuditEventPayload) {
  postAuditEvent(payload).catch(() => undefined);
}

export async function createClinicalReview(payload: JavaClinicalReviewPayload): Promise<JavaClinicalReview> {
  const response = await javaFetch('/api/clinical-reviews', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Java clinical review service returned ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

export async function fetchClinicalReviews(status = 'OPEN', limit = 50): Promise<JavaClinicalReview[]> {
  const params = new URLSearchParams({ status, limit: String(limit) });
  const response = await javaFetch(`/api/clinical-reviews?${params.toString()}`, { method: 'GET' });

  if (!response.ok) {
    throw new Error(`Java clinical review service returned ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

export async function updateClinicalReview(
  reviewId: string,
  payload: {
    status: 'ACKNOWLEDGED' | 'RESOLVED'; assignedTo?: string; resolution?: string;
    overrideRecommendation?: string; overrideReason?: string; actorId: string;
  },
): Promise<JavaClinicalReview> {
  const response = await javaFetch(`/api/clinical-reviews/${encodeURIComponent(reviewId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Java clinical review service returned ${response.status}: ${await response.text()}`);
  }

  return response.json();
}

export async function createTelehealthVerification(
  payload: JavaTelehealthVerificationPayload,
): Promise<JavaTelehealthVerification> {
  const response = await javaFetch('/api/telehealth-verifications', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Java telehealth verification service returned ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

export async function fetchTelehealthVerification(
  verificationId: string,
): Promise<JavaTelehealthVerification> {
  const response = await javaFetch(`/api/telehealth-verifications/${encodeURIComponent(verificationId)}`, {
    method: 'GET',
  });

  if (!response.ok) {
    throw new Error(`Java telehealth verification service returned ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

export async function fetchTelehealthVerificationHistory(
  patientId: string,
  limit = 25,
): Promise<JavaTelehealthVerification[]> {
  const params = new URLSearchParams({ patientId, limit: String(Math.min(Math.max(limit, 1), 100)) });
  const response = await javaFetch(`/api/telehealth-verifications?${params.toString()}`, {
    method: 'GET',
  });
  if (!response.ok) {
    throw new Error(`Java telehealth history service returned ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

export async function updateTelehealthVerification(
  verificationId: string,
  payload: {
    status: TelehealthVerificationStatus;
    clinicianId: string;
    verificationNotes?: string;
    actorId?: string;
  },
): Promise<JavaTelehealthVerification> {
  const response = await javaFetch(`/api/telehealth-verifications/${encodeURIComponent(verificationId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Java telehealth verification service returned ${response.status}: ${await response.text()}`);
  }
  return response.json();
}
