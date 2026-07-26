import 'server-only';

import nodemailer from 'nodemailer';
import { randomUUID } from 'node:crypto';
import { errorCode } from '@/services/safeLogger';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';
import { secretValue } from '@/services/infrastructure/secrets';

function emailTransport() {
  const user = process.env.EMAIL_USER;
  const password = secretValue('EMAIL_PASSWORD');
  if (!user || !password) return null;
  return {
    user,
    transporter: nodemailer.createTransport({ service: 'gmail', auth: { user, pass: password } }),
  };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  })[character] || character);
}

export async function sendOtpEmail(email: string, otp: string, purpose: 'signup' | 'reset') {
  const correlationId = randomUUID();
  const startedAt = Date.now();
  const delivery = emailTransport();
  if (!delivery) {
    if (process.env.NODE_ENV === 'production') throw new Error('Email delivery is not configured.');
    await recordOperationalEventSafe({
      type: 'service.call.failed', service: 'email-notification', outcome: 'degraded', correlationId,
      latencyMs: Date.now() - startedAt, errorCode: 'development_delivery_not_configured', metadata: { purpose },
    });
    return { delivered: false, developmentOtp: otp };
  }

  try {
    await delivery.transporter.sendMail({
      from: process.env.EMAIL_FROM || delivery.user,
      to: email,
      subject: purpose === 'signup' ? 'Verify your Zentro account' : 'Reset your Zentro password',
      text: `Your Zentro verification code is ${otp}. It expires in 10 minutes. If you did not request this, ignore this email.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto"><h2>Zentro verification</h2><p>Your one-time verification code is:</p><p style="font-size:30px;font-weight:700;letter-spacing:6px">${otp}</p><p>This code expires in 10 minutes. Do not share it with anyone.</p></div>`,
    });
    await recordOperationalEventSafe({
      type: 'service.call.completed', service: 'email-notification', outcome: 'succeeded', correlationId,
      latencyMs: Date.now() - startedAt, metadata: { purpose },
    });
  } catch (error) {
    await recordOperationalEventSafe({
      type: 'service.call.failed', service: 'email-notification', outcome: 'failed', correlationId,
      latencyMs: Date.now() - startedAt, errorCode: errorCode(error), metadata: { purpose },
    });
    throw error;
  }
  return { delivered: true };
}

/**
 * Sends a deliberately PHI-minimized appointment alert. Appointment details
 * stay behind the authenticated portal and are never copied into the email.
 */
export async function sendAppointmentEmailAlert(email: string, appointmentId: string) {
  const correlationId = randomUUID();
  const startedAt = Date.now();
  const delivery = emailTransport();
  if (!delivery) {
    await recordOperationalEventSafe({
      type: 'service.call.failed', service: 'email-notification', workflow: 'appointment_alert',
      outcome: 'degraded', correlationId, latencyMs: Date.now() - startedAt,
      errorCode: 'delivery_not_configured', metadata: { template: 'appointment_booked_v1' },
    });
    return { delivered: false as const, reason: 'delivery_not_configured' as const };
  }

  try {
    await delivery.transporter.sendMail({
      from: process.env.EMAIL_FROM || delivery.user,
      to: email,
      subject: 'Your Zentro appointment was booked',
      text: 'An appointment was booked in your Zentro account. Sign in to Zentro to review the date, time, clinician, and location. If you did not make this booking, contact Zentro support. Do not reply with medical information.',
      html: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto"><h2>Appointment booked</h2><p>An appointment was booked in your Zentro account.</p><p>Sign in to Zentro to securely review the date, time, clinician, and location.</p><p style="color:#52666a;font-size:13px">If you did not make this booking, contact Zentro support. Do not reply with medical information.</p></div>',
      headers: { 'X-Zentro-Notification': 'appointment_booked_v1' },
    });
    await recordOperationalEventSafe({
      type: 'service.call.completed', service: 'email-notification', workflow: 'appointment_alert',
      outcome: 'succeeded', correlationId, subjectRef: `appointment:${appointmentId}`,
      latencyMs: Date.now() - startedAt, metadata: { template: 'appointment_booked_v1' },
    });
    return { delivered: true as const };
  } catch (error) {
    await recordOperationalEventSafe({
      type: 'service.call.failed', service: 'email-notification', workflow: 'appointment_alert',
      outcome: 'failed', correlationId, subjectRef: `appointment:${appointmentId}`,
      latencyMs: Date.now() - startedAt, errorCode: errorCode(error),
      metadata: { template: 'appointment_booked_v1' },
    });
    return { delivered: false as const, reason: 'provider_error' as const };
  }
}

export async function sendSupportContactEmail(input: {
  name: string;
  email: string;
  topic: string;
  message: string;
}) {
  const correlationId = randomUUID();
  const startedAt = Date.now();
  const delivery = emailTransport();
  if (!delivery) throw new Error('Email delivery is not configured.');
  const recipient = process.env.CONTACT_EMAIL_TO?.trim() || delivery.user;

  try {
    await delivery.transporter.sendMail({
      from: process.env.EMAIL_FROM || delivery.user,
      to: recipient,
      replyTo: input.email,
      subject: `Zentro support request: ${input.topic}`,
      text: `New Zentro support request\n\nName: ${input.name}\nReply email: ${input.email}\nTopic: ${input.topic}\n\nMessage:\n${input.message}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto"><h2>New Zentro support request</h2><p><strong>Name:</strong> ${escapeHtml(input.name)}</p><p><strong>Reply email:</strong> ${escapeHtml(input.email)}</p><p><strong>Topic:</strong> ${escapeHtml(input.topic)}</p><hr><p style="white-space:pre-wrap">${escapeHtml(input.message)}</p></div>`,
      headers: { 'X-Zentro-Notification': 'support_contact_v1' },
    });
    await recordOperationalEventSafe({
      type: 'service.call.completed', service: 'email-notification', workflow: 'support_contact',
      outcome: 'succeeded', correlationId, latencyMs: Date.now() - startedAt,
      metadata: { template: 'support_contact_v1', topic: input.topic },
    });
    return { delivered: true as const, correlationId };
  } catch (error) {
    await recordOperationalEventSafe({
      type: 'service.call.failed', service: 'email-notification', workflow: 'support_contact',
      outcome: 'failed', correlationId, latencyMs: Date.now() - startedAt,
      errorCode: errorCode(error), metadata: { template: 'support_contact_v1', topic: input.topic },
    });
    throw error;
  }
}
