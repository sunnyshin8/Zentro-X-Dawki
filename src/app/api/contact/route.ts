import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sendSupportContactEmail } from '@/services/auth/authMail';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';

const topics = {
  'platform-support': 'Platform support',
  appointment: 'Appointment',
  telehealth: 'Telehealth',
  'account-access': 'Account access',
  privacy: 'Privacy request',
} as const;

const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(254),
  topic: z.enum(Object.keys(topics) as [keyof typeof topics, ...(keyof typeof topics)[]]),
  message: z.string().trim().min(10).max(2_000),
}).strict();

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'contact-email', 5);
  if (limited) return limited;
  const parsed = contactSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Check your name, email, topic, and message.' }, { status: 400 });
  }
  try {
    const delivery = await sendSupportContactEmail({
      ...parsed.data,
      topic: topics[parsed.data.topic],
    });
    return NextResponse.json({ message: 'Your message was delivered to Zentro support.', reference: delivery.correlationId }, {
      status: 201,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    safeLog('warn', 'contact_email_delivery_failed', { error_code: errorCode(error) });
    return NextResponse.json({ error: 'Email delivery failed. Please try again shortly.' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' },
    });
  }
}
