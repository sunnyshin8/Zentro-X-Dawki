import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceRateLimit } from '@/services/rateLimit';
import { createOrRefreshPendingUser, publicUser } from '@/services/auth/authStore';
import { generateOtp, hashOtp, hashPassword } from '@/services/auth/authSecurity';
import { emailSchema, mobileSchema, passwordSchema } from '@/services/auth/authSchemas';
import { saveOtp } from '@/services/auth/authStore';
import { sendOtpEmail } from '@/services/auth/authMail';
import { errorCode, safeLog } from '@/services/safeLogger';
import { saveClinicianApplication } from '@/services/auth/clinicianApplicationStore';

const schema = z.object({
  fullName: z.string().trim()
    .min(2, 'Full name must contain at least 2 characters.')
    .max(100, 'Full name is too long.'),
  mobile: mobileSchema,
  email: emailSchema,
  password: passwordSchema,
  accountType: z.enum(['patient', 'clinician_application']).default('patient'),
  clinicianProfile: z.object({
    professionalRole: z.enum(['doctor', 'clinician']),
    specialty: z.string().trim().min(2, 'Enter your specialty.').max(120),
    registrationNumber: z.string().trim().min(4, 'Enter a valid professional registration number.').max(100),
    institution: z.string().trim().min(2, 'Enter your clinic, hospital, or institution.').max(180),
    yearsExperience: z.coerce.number().int().min(0).max(60),
    declarationAccepted: z.literal(true, { error: 'Confirm that the professional information is accurate.' }),
  }).optional(),
}).superRefine((value, context) => {
  if (value.accountType === 'clinician_application' && !value.clinicianProfile) {
    context.addIssue({ code: 'custom', path: ['clinicianProfile'], message: 'Complete the clinician application details.' });
  }
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please check your account details.', fields: parsed.error.flatten().fieldErrors }, { status: 400 });
  }
  const ipLimited = await enforceRateLimit(request, 'auth-signup-ip-v2', 20, 15 * 60 * 1000);
  if (ipLimited) return ipLimited;
  const accountLimited = await enforceRateLimit(request, 'auth-signup-account-v2', 3, 10 * 60 * 1000, parsed.data.email);
  if (accountLimited) return accountLimited;
  try {
    const password = await hashPassword(parsed.data.password);
    const user = await createOrRefreshPendingUser({
      fullName: parsed.data.fullName,
      mobile: parsed.data.mobile,
      email: parsed.data.email,
      passwordHash: password.hash,
      passwordSalt: password.salt,
    });
    if (parsed.data.accountType === 'clinician_application' && parsed.data.clinicianProfile) {
      await saveClinicianApplication({
        email: user.email,
        fullName: user.fullName,
        mobile: user.mobile,
        professionalRole: parsed.data.clinicianProfile.professionalRole,
        specialty: parsed.data.clinicianProfile.specialty,
        registrationNumber: parsed.data.clinicianProfile.registrationNumber,
        institution: parsed.data.clinicianProfile.institution,
        yearsExperience: parsed.data.clinicianProfile.yearsExperience,
      });
    }
    const otp = generateOtp();
    await saveOtp(user.email, 'signup', hashOtp(user.email, 'signup', otp));
    const delivery = await sendOtpEmail(user.email, otp, 'signup');
    return NextResponse.json({
      user: publicUser(user),
      message: parsed.data.accountType === 'clinician_application'
        ? 'Verification code sent. Clinical access remains pending credential review.'
        : delivery.delivered ? 'Verification code sent.' : 'Development verification code generated.',
      applicationStatus: parsed.data.accountType === 'clinician_application' ? 'EMAIL_VERIFICATION_PENDING' : undefined,
      ...('developmentOtp' in delivery ? { developmentOtp: delivery.developmentOtp } : {}),
    }, { status: 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    if (error instanceof Error && error.message === 'account_exists') {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }
    safeLog('error', 'auth_signup_failed', { error_code: errorCode(error) });
    return NextResponse.json({ error: 'Account creation is temporarily unavailable.' }, { status: 503 });
  }
}
