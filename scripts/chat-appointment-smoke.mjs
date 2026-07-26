import assert from 'node:assert/strict';
import { createTestSession } from './auth-test-session.mjs';

const appUrl = process.env.DAWKI_CHAT_APP_URL || 'http://localhost:3000';
const id = crypto.randomUUID();
const client = `chat-booking-${id}`;
let cookie = '';
let appointmentId = '';
let session;

async function request(path, init = {}) {
  const response = await fetch(`${appUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': client,
      ...(cookie ? { Cookie: cookie } : {}),
      ...(init.headers || {}),
    },
  });
  const text = await response.text();
  return { response, body: text ? JSON.parse(text) : null };
}

async function cleanup() {
  if (appointmentId && cookie) {
    await request('/api/clinician/appointments', {
      method: 'PATCH',
      body: JSON.stringify({ appointmentId, reason: 'Automated chat booking smoke cleanup' }),
    }).catch(() => undefined);
  }
  await session?.cleanup();
}

async function run() {
  session = await createTestSession(appUrl);
  cookie = session.cookie;
  assert.match(cookie, /^dawki_session=/);

  const offer = await request('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ message: 'Book an appointment with Dr. Sarah Chen tomorrow' }),
  });
  assert.equal(offer.response.status, 200, JSON.stringify(offer.body));
  assert.equal(offer.body.retrieval_mode, 'appointment-offer');
  assert.ok(offer.body.action.slots.length > 0);
  const slot = offer.body.action.slots[0];

  const booking = await request('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ message: 'Confirm appointment booking', appointmentSelection: slot }),
  });
  assert.equal(booking.response.status, 201, JSON.stringify(booking.body));
  assert.equal(booking.body.retrieval_mode, 'appointment-booked');
  assert.equal(booking.body.action.appointment.patientId, session.userId);
  assert.equal(booking.body.action.appointment.date, slot.date);
  assert.equal(booking.body.action.appointment.time, slot.time);
  appointmentId = booking.body.action.appointment.appointmentId;

  const duplicate = await request('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ message: 'Confirm appointment booking', appointmentSelection: slot }),
  });
  assert.equal(duplicate.response.status, 409);

  const appointments = await request('/api/clinician/appointments?filter=upcoming&limit=100');
  assert.equal(appointments.response.status, 200);
  assert.ok(appointments.body.appointments.some((appointment) => appointment.appointmentId === appointmentId));

  console.log(`Dawki chat appointment smoke passed: offered, confirmed, persisted, duplicate-blocked, and cleaned up ${slot.date} ${slot.time}.`);
}

run().finally(cleanup).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
