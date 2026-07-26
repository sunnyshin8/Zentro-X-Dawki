import 'server-only';

import { randomUUID } from 'node:crypto';
import type { AuthUser } from '@/services/auth/authStore';
import { sendAppointmentEmailAlert } from '@/services/auth/authMail';
import { hasActiveConsent, recordConsent } from '@/services/consent/consentStore';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';
import { errorCode } from '@/services/safeLogger';

export type AppointmentEmailResult =
  | { delivered: true }
  | { delivered: false; reason: 'consent_required' | 'delivery_not_configured' | 'provider_error' | 'notification_unavailable' };

export async function notifyAppointmentBooked(input: {
  user: AuthUser;
  appointmentId: string;
  explicitOptIn?: boolean;
  correlationId?: string;
}): Promise<AppointmentEmailResult> {
  const correlationId = input.correlationId || randomUUID();
  try {
    if (input.explicitOptIn) {
      await recordConsent({
        tenantId: input.user.tenantId,
        userId: input.user.id,
        purpose: 'communications_email',
        policyVersion: 'zentro-email-alerts-v1',
        status: 'granted',
        correlationId,
      });
    }
    const allowed = await hasActiveConsent(input.user.tenantId, input.user.id, 'communications_email');
    if (!allowed) return { delivered: false, reason: 'consent_required' };
    return await sendAppointmentEmailAlert(input.user.email, input.appointmentId);
  } catch (error) {
    await recordOperationalEventSafe({
      type: 'service.call.failed', tenantId: input.user.tenantId,
      service: 'email-notification', workflow: 'appointment_alert', outcome: 'degraded',
      correlationId, subjectRef: `appointment:${input.appointmentId}`,
      errorCode: errorCode(error), metadata: { stage: 'consent_or_delivery' },
    });
    return { delivered: false, reason: 'notification_unavailable' };
  }
}
