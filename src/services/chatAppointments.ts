import 'server-only';

import type { AuthUser } from '@/services/auth/authStore';
import {
  createJavaAppointment,
  fetchJavaAppointments,
  type JavaAppointment,
} from '@/services/javaMicroservice';

export interface ChatAppointmentSlot {
  clinician: string;
  department: string;
  date: string;
  time: string;
  location: string;
}

const CLINICIANS = [
  { clinician: 'Dr. Sarah Chen', department: 'General Medicine', aliases: ['sarah', 'chen', 'general medicine'] },
  { clinician: 'Dr. Michael Brown', department: 'Cardiology', aliases: ['michael', 'brown', 'cardiology'] },
  { clinician: 'Dr. Emily Wilson', department: 'Dermatology', aliases: ['emily', 'wilson', 'dermatology'] },
] as const;
const TIMES = ['09:00', '10:30', '14:00', '15:30'] as const;
const LOCATION = 'Zentro Care Hub';
const TIME_ZONE = 'Asia/Kolkata';

export function isAppointmentBookingIntent(message: string) {
  return /\b(?:book|schedule|make|need|want|arrange|set\s*up)\b[\s\S]{0,60}\b(?:appointment|doctor|clinician|consultation)\b/i.test(message)
    || /\bappointment\b[\s\S]{0,40}\b(?:book|schedule|doctor|clinician)\b/i.test(message);
}

function isoToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function requestedClinicians(message: string) {
  const normalized = message.toLowerCase();
  const matches = CLINICIANS.filter((entry) => entry.aliases.some((alias) => normalized.includes(alias)));
  return matches.length ? matches : CLINICIANS;
}

function requestedDate(message: string) {
  const explicit = message.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1];
  if (explicit) return explicit;
  if (/\btomorrow\b/i.test(message)) return addDays(isoToday(), 1);
  return null;
}

function requestedTime(message: string) {
  const match = message.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : null;
}

function candidateSlots(message: string) {
  const datePreference = requestedDate(message);
  const timePreference = requestedTime(message);
  const slots: ChatAppointmentSlot[] = [];
  const today = isoToday();

  for (let offset = 1; offset <= 14; offset += 1) {
    const date = addDays(today, offset);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (weekday === 0 || weekday === 6 || (datePreference && date !== datePreference)) continue;
    for (const clinician of requestedClinicians(message)) {
      for (const time of TIMES) {
        if (timePreference && time !== timePreference) continue;
        slots.push({
          clinician: clinician.clinician,
          department: clinician.department,
          date,
          time,
          location: LOCATION,
        });
      }
    }
  }
  return slots;
}

function slotKey(slot: Pick<ChatAppointmentSlot, 'clinician' | 'date' | 'time'>) {
  return `${slot.clinician.toLowerCase()}|${slot.date}|${slot.time}`;
}

async function occupiedSlotKeys() {
  const data = await fetchJavaAppointments('upcoming', 500) as { appointments?: JavaAppointment[] };
  return new Set((data.appointments || [])
    .filter((appointment) => appointment.status.toLowerCase() !== 'cancelled')
    .map(slotKey));
}

export async function findChatAppointmentSlots(message: string, limit = 5) {
  const occupied = await occupiedSlotKeys();
  return candidateSlots(message).filter((slot) => !occupied.has(slotKey(slot))).slice(0, limit);
}

export async function bookChatAppointment(user: AuthUser, selection: ChatAppointmentSlot) {
  const allowed = candidateSlots(`${selection.clinician} ${selection.date} ${selection.time}`)
    .some((slot) => slotKey(slot) === slotKey(selection)
      && slot.department === selection.department
      && slot.location === selection.location);
  if (!allowed) throw new Error('invalid_appointment_slot');

  const occupied = await occupiedSlotKeys();
  if (occupied.has(slotKey(selection))) throw new Error('appointment_slot_unavailable');

  try {
    return await createJavaAppointment({
      patientId: user.id,
      patientName: user.fullName,
      patientAge: 0,
      patientGender: 'Unknown',
      patientCity: 'Zentro Clinic',
      feverActive: false,
      date: selection.date,
      time: selection.time,
      type: 'Consultation',
      clinician: selection.clinician,
      department: selection.department,
      location: selection.location,
      notes: 'Booked through Dawki chat after patient confirmation.',
      actorId: user.id,
    }) as JavaAppointment;
  } catch (error) {
    if (error instanceof Error && error.message.includes('returned 409')) {
      throw new Error('appointment_slot_unavailable');
    }
    throw error;
  }
}

export function formatAppointmentSlot(slot: Pick<ChatAppointmentSlot, 'date' | 'time'>) {
  const date = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${slot.date}T00:00:00Z`));
  const [hourValue, minute] = slot.time.split(':').map(Number);
  const suffix = hourValue >= 12 ? 'PM' : 'AM';
  const hour = hourValue % 12 || 12;
  return `${date} at ${hour}:${String(minute).padStart(2, '0')} ${suffix}`;
}
