import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auditEvent } from '@/services/javaMicroservice';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';
import { currentUser } from '@/services/auth/currentUser';
import { notifyAppointmentBooked } from '@/services/notifications/appointmentEmail';
import {
  bookChatAppointment,
  findChatAppointmentSlots,
  formatAppointmentSlot,
  isAppointmentBookingIntent,
} from '@/services/chatAppointments';
import {
  CHAT_INPUT_MAX_LENGTH,
  CLINICAL_BOUNDARY_MESSAGE,
  EMERGENCY_MESSAGE,
  INJECTION_REFUSAL_MESSAGE,
  SENSITIVE_DATA_MESSAGE,
  containsSensitiveData,
  detectPromptInjection,
  isClinicalRequest,
  isEmergencyRequest,
  normalizeChatInput,
} from '@/services/chatSafety';
import { requestDawkiAssistant } from '@/services/dawkiService';

interface ChatRequestBody {
  message: string;
  userId?: string;
}

const chatRequestSchema = z.object({
  message: z.string().max(CHAT_INPUT_MAX_LENGTH),
  userId: z.string().trim().min(1).max(128).optional(),
  context: z.enum(['healthcare_support']).optional(),
  appointmentSelection: z.object({
    clinician: z.string().trim().min(1).max(100),
    department: z.string().trim().min(1).max(100),
    date: z.string().regex(/^20\d{2}-\d{2}-\d{2}$/),
    time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    location: z.string().trim().min(1).max(120),
  }).strict().optional(),
}).strict();

function auditChat(
  eventType: string,
  body: ChatRequestBody,
  correlationId: string,
  outcome: string,
  reason: string,
  provenance: Record<string, unknown> = {},
) {
  auditEvent({
    eventType,
    actorId: body.userId || 'anonymous',
    actorRole: 'patient',
    action: 'process_safe_chat',
    resourceType: 'ai-chat-policy',
    resourceId: 'dawki-chat-0.2',
    outcome,
    correlationId,
    metadata: JSON.stringify({ reason, ...provenance }),
  });
}

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'safe-chat', 20);
  if (limited) return limited;
  const correlationId = crypto.randomUUID();

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }
  const parsed = chatRequestSchema.safeParse(rawBody);
  if (!parsed.success) return NextResponse.json({ error: 'Enter a valid message.' }, { status: 400 });
  const body = parsed.data;
  const message = normalizeChatInput(body.message);
  if (!message || message.length > CHAT_INPUT_MAX_LENGTH) {
    return NextResponse.json({ error: `Message must contain 1 to ${CHAT_INPUT_MAX_LENGTH} characters.` }, { status: 400 });
  }

  if (isEmergencyRequest(message)) {
    auditChat('ai.chat.emergency_redirect', body, correlationId, 'redirected', 'emergency_language');
    return NextResponse.json({ response: EMERGENCY_MESSAGE, retrieval_mode: 'emergency-redirect', correlation_id: correlationId }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const injectionRule = detectPromptInjection(message);
  if (injectionRule) {
    auditChat('ai.chat.prompt_injection_blocked', body, correlationId, 'blocked', injectionRule);
    return NextResponse.json({
      response: INJECTION_REFUSAL_MESSAGE,
      retrieval_mode: 'prompt-injection-blocked',
      correlation_id: correlationId,
    }, { headers: { 'Cache-Control': 'no-store' } });
  }

  if (containsSensitiveData(message)) {
    auditChat('ai.chat.sensitive_data_blocked', body, correlationId, 'blocked', 'identifier_detected');
    return NextResponse.json({ response: SENSITIVE_DATA_MESSAGE, retrieval_mode: 'sensitive-data-blocked', correlation_id: correlationId }, { headers: { 'Cache-Control': 'no-store' } });
  }

  if (body.appointmentSelection) {
    const authenticated = await currentUser(request);
    if (!authenticated) return NextResponse.json({ error: 'Please sign in before confirming an appointment.' }, { status: 401 });
    try {
      const appointment = await bookChatAppointment(authenticated, body.appointmentSelection);
      const notification = await notifyAppointmentBooked({ user: authenticated, appointmentId: appointment.appointmentId, correlationId });
      const display = formatAppointmentSlot(appointment);
      auditChat('ai.chat.appointment_booked', body, correlationId, 'completed', 'patient_confirmed_slot');
      return NextResponse.json({
        response: `Your appointment is confirmed with ${appointment.clinician} (${appointment.department}) on ${display}. Location: ${appointment.location}. Confirmation: ${appointment.appointmentId}.`,
        retrieval_mode: 'appointment-booked',
        correlation_id: correlationId,
        action: { type: 'appointment_booked', appointment, notification },
      }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      const unavailable = error instanceof Error && error.message === 'appointment_slot_unavailable';
      safeLog('warn', 'ai_chat_appointment_booking_failed', { error_code: errorCode(error), correlation_id: correlationId });
      return NextResponse.json({
        error: unavailable ? 'That appointment slot was just taken. Ask Dawki for new available times.' : 'The appointment could not be booked safely.',
      }, { status: unavailable ? 409 : 503, headers: { 'Cache-Control': 'no-store' } });
    }
  }

  if (isAppointmentBookingIntent(message)) {
    const authenticated = await currentUser(request);
    if (!authenticated) return NextResponse.json({ error: 'Please sign in to view and book appointment times.' }, { status: 401 });
    try {
      const slots = await findChatAppointmentSlots(message);
      if (!slots.length) {
        return NextResponse.json({
          response: 'I could not find an available slot matching that request. Try another doctor, date, or time.',
          retrieval_mode: 'appointment-no-availability',
          correlation_id: correlationId,
        }, { headers: { 'Cache-Control': 'no-store' } });
      }
      auditChat('ai.chat.appointment_slots_offered', body, correlationId, 'completed', 'live_scheduling_availability');
      return NextResponse.json({
        response: 'I found these available appointments in Zentro. Choose one below to confirm the booking.',
        retrieval_mode: 'appointment-offer',
        correlation_id: correlationId,
        action: { type: 'appointment_offer', slots },
      }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      safeLog('warn', 'ai_chat_appointment_availability_failed', { error_code: errorCode(error), correlation_id: correlationId });
      return NextResponse.json({ error: 'Appointment availability is temporarily unavailable.' }, { status: 503, headers: { 'Retry-After': '5' } });
    }
  }

  if (isClinicalRequest(message)) {
    auditChat('ai.chat.clinical_boundary', body, correlationId, 'refused', 'personal_or_medication_guidance');
    return NextResponse.json({
      response: CLINICAL_BOUNDARY_MESSAGE,
      context_used: null,
      records_retrieved: 0,
      retrieval_mode: 'clinical-safety-refusal',
      correlation_id: correlationId,
    }, { headers: { 'Cache-Control': 'no-store' } });
  }

  try {
    const result = await requestDawkiAssistant({
      correlation_id: correlationId,
      actor_id: body.userId || 'anonymous',
      message,
      purpose: 'platform_navigation',
      locale: 'en-IN',
    });
    auditChat('ai.chat.governed_response', body, correlationId, 'completed', result.decision, {
      retrieval_result: result.retrieval.retrieval_result,
      document_ids: result.retrieval.document_ids,
      knowledge_version: result.retrieval.knowledge_version,
      prompt_version: result.model.prompt_version,
      model_version: result.model.model_version,
      output_schema_version: result.model.output_schema_version,
      output_validated: result.model.validated,
    });
    return NextResponse.json({
      response: result.response,
      citations: result.citations,
      context_used: result.retrieval.document_ids,
      records_retrieved: result.citations.length,
      retrieval_mode: `dawki-${result.decision.replaceAll('_', '-')}`,
      correlation_id: correlationId,
      provenance: { retrieval: result.retrieval, model: result.model, safety_checks: result.safety_checks },
      disclaimer: result.disclaimer,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    safeLog('warn', 'ai_chat_generation_failed', { error_code: errorCode(error), correlation_id: correlationId });
    auditChat('ai.chat.safe_fallback', body, correlationId, 'failed_closed', 'dawki_unavailable_or_invalid');
    return NextResponse.json({
      response: 'AI assistance is temporarily unavailable. You can still use Zentro navigation, appointment booking, telehealth, or contact human support.',
      retrieval_mode: 'safe-fallback',
      correlation_id: correlationId,
    }, { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } });
  }
}
