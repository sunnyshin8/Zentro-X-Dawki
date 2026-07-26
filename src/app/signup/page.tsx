'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, IconButton, InputAdornment, LinearProgress, Link as MuiLink, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import AuthShell from '@/components/auth/AuthShell';

interface SignupResponse { error?: string; developmentOtp?: string; fields?: Record<string, string[]> }

const COUNTRIES = [
  { code: '+91', name: 'India', flag: '🇮🇳', digits: 10 },
  { code: '+1', name: 'US / Canada', flag: '🇺🇸', minDigits: 10, maxDigits: 10 },
  { code: '+44', name: 'United Kingdom', flag: '🇬🇧', minDigits: 9, maxDigits: 10 },
  { code: '+971', name: 'UAE', flag: '🇦🇪', minDigits: 9, maxDigits: 9 },
  { code: '+61', name: 'Australia', flag: '🇦🇺', minDigits: 9, maxDigits: 9 },
  { code: '+65', name: 'Singapore', flag: '🇸🇬', minDigits: 8, maxDigits: 8 },
] as const;

type FormField = 'fullName' | 'mobile' | 'email' | 'password' | 'confirmPassword' | 'specialty' | 'registrationNumber' | 'institution' | 'yearsExperience' | 'declarationAccepted';
type FieldErrors = Partial<Record<FormField, string>>;

function passwordStrength(password: string) {
  if (!password) return { label: '', score: 0, color: '#d5e0e2' };
  const characterClasses = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password)).length;
  let score = 0;
  if (password.length >= 10) score += 1;
  if (characterClasses >= 3) score += 1;
  if (characterClasses === 4) score += 1;
  if (password.length >= 14) score += 1;
  const levels = [
    { label: 'Weak', color: '#c8463b' },
    { label: 'Moderate', color: '#c27a12' },
    { label: 'Strong', color: '#25806f' },
    { label: 'Very strong', color: '#087f5b' },
  ];
  return { ...levels[Math.max(0, score - 1)], score: Math.max(1, score) };
}

export default function SignUpPage() {
  const router = useRouter();
  const [step, setStep] = useState<'details' | 'verify'>('details');
  const [form, setForm] = useState({ fullName: '', mobile: '', email: '', password: '', confirmPassword: '' });
  const [accountType, setAccountType] = useState<'patient' | 'clinician_application'>('patient');
  const [clinicianProfile, setClinicianProfile] = useState({
    professionalRole: 'doctor' as 'doctor' | 'clinician',
    specialty: '',
    registrationNumber: '',
    institution: '',
    yearsExperience: '',
    declarationAccepted: false,
  });
  const [countryCode, setCountryCode] = useState('+91');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [otp, setOtp] = useState('');
  const [developmentOtp, setDevelopmentOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('account') === 'clinician') {
      setAccountType('clinician_application');
    }
  }, []);

  const update = (field: FormField) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = field === 'mobile' ? event.target.value.replace(/\D/g, '').slice(0, 15) : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validateDetails = () => {
    const next: FieldErrors = {};
    const country = COUNTRIES.find((entry) => entry.code === countryCode) || COUNTRIES[0];
    const minimumDigits = 'digits' in country ? country.digits : country.minDigits;
    const maximumDigits = 'digits' in country ? country.digits : country.maxDigits;
    if (form.fullName.trim().length < 2) next.fullName = 'Enter your full name (at least 2 characters).';
    if (form.mobile.length < minimumDigits || form.mobile.length > maximumDigits) {
      next.mobile = minimumDigits === maximumDigits
        ? `Enter a ${minimumDigits}-digit mobile number for ${country.name}.`
        : `Enter ${minimumDigits} to ${maximumDigits} digits for ${country.name}.`;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address, such as name@example.com.';
    if (form.password.length < 10) next.password = 'Password must be at least 10 characters.';
    else if (!/[a-z]/.test(form.password)) next.password = 'Add at least one lowercase letter.';
    else if (!/[A-Z]/.test(form.password)) next.password = 'Add at least one uppercase letter.';
    else if (!/\d/.test(form.password)) next.password = 'Add at least one number.';
    if (!form.confirmPassword) next.confirmPassword = 'Confirm your password.';
    else if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match.';
    if (accountType === 'clinician_application') {
      if (clinicianProfile.specialty.trim().length < 2) next.specialty = 'Enter your clinical specialty.';
      if (clinicianProfile.registrationNumber.trim().length < 4) next.registrationNumber = 'Enter your professional registration or licence number.';
      if (clinicianProfile.institution.trim().length < 2) next.institution = 'Enter your clinic, hospital, or institution.';
      const experience = Number(clinicianProfile.yearsExperience);
      if (clinicianProfile.yearsExperience === '' || !Number.isInteger(experience) || experience < 0 || experience > 60) next.yearsExperience = 'Enter whole years of experience from 0 to 60.';
      if (!clinicianProfile.declarationAccepted) next.declarationAccepted = 'You must confirm that these professional details are accurate.';
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  async function createAccount(event?: React.FormEvent) {
    event?.preventDefault();
    setError('');
    setNotice('');
    if (!validateDetails()) {
      setError('Please correct the highlighted fields below.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          mobile: `${countryCode}${form.mobile}`,
          email: form.email.trim(),
          password: form.password,
          accountType,
          ...(accountType === 'clinician_application' ? {
            clinicianProfile: {
              ...clinicianProfile,
              yearsExperience: Number(clinicianProfile.yearsExperience),
            },
          } : {}),
        }),
      });
      const body = await response.json() as SignupResponse;
      if (!response.ok) {
        if (body.fields && Object.keys(body.fields).length) {
          const serverErrors: FieldErrors = {};
          for (const field of ['fullName', 'mobile', 'email', 'password'] as const) {
            if (body.fields[field]?.[0]) serverErrors[field] = body.fields[field][0];
          }
          setFieldErrors((current) => ({ ...current, ...serverErrors }));
          setError('Please correct the highlighted fields below.');
          return;
        }
        const retryAfter = Number(response.headers.get('Retry-After') || 0);
        throw new Error(response.status === 429 && retryAfter
          ? `Too many signup attempts. Try again in ${Math.ceil(retryAfter / 60)} minute${retryAfter > 60 ? 's' : ''}.`
          : body.error || Object.values(body.fields || {}).flat()[0] || 'Account creation failed.');
      }
      setDevelopmentOtp(body.developmentOtp || '');
      setStep('verify');
      if (accountType === 'clinician_application') {
        setNotice('Email verification is required. After verification, your professional credentials will remain pending review.');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Account creation failed.');
    } finally {
      setLoading(false);
    }
  }

  const strength = passwordStrength(form.password);
  const selectedCountry = COUNTRIES.find((entry) => entry.code === countryCode) || COUNTRIES[0];

  async function resendCode() {
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/auth/resend-otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.email }) });
      const body = await response.json() as SignupResponse & { message?: string };
      if (!response.ok) {
        const retryAfter = Number(response.headers.get('Retry-After') || 0);
        throw new Error(response.status === 429 && retryAfter
          ? `Please wait ${Math.ceil(retryAfter / 60)} minute${retryAfter > 60 ? 's' : ''} before requesting another code.`
          : body.error || 'A new code could not be sent.');
      }
      setDevelopmentOtp(body.developmentOtp || '');
      setNotice('A new verification code has been sent.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'A new code could not be sent.');
    } finally {
      setLoading(false);
    }
  }

  async function verifyAccount(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/auth/verify-otp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.email, otp }) });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || 'Verification failed.');
      window.dispatchEvent(new Event('auth-changed'));
      router.replace('/dashboard');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={step === 'details' ? (accountType === 'patient' ? 'Create your account' : 'Join the clinical community') : 'Verify your email'}
      subtitle={step === 'details'
        ? accountType === 'patient' ? 'Use your personal details to create a patient account.' : 'Create an account and submit your professional credentials for review.'
        : `Enter the six-digit code sent to ${form.email}.`}
    >
      {error && <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2.5 }}>{notice}</Alert>}
      {developmentOtp && step === 'verify' && <Alert severity="info" sx={{ mb: 2.5 }}>Development code: <strong>{developmentOtp}</strong>. Configure email credentials before production.</Alert>}
      {step === 'details' ? (
        <Box component="form" onSubmit={createAccount} noValidate>
          <Stack spacing={2}>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>
              <Paper
                component="button"
                type="button"
                onClick={() => { setAccountType('patient'); setFieldErrors({}); }}
                elevation={0}
                sx={{ p: 1.5, textAlign: 'left', cursor: 'pointer', borderRadius: 2.5, border: '1px solid', borderColor: accountType === 'patient' ? '#0b7778' : '#dce7e8', bgcolor: accountType === 'patient' ? '#eef8f6' : '#fff', color: '#17383e' }}
              >
                <PersonOutlineRoundedIcon sx={{ color: '#147b70', fontSize: 22 }} />
                <Typography variant="body2" sx={{ fontWeight: 800 }}>Patient</Typography>
                <Typography variant="caption" sx={{ color: '#718589' }}>Access personal care</Typography>
              </Paper>
              <Paper
                component="button"
                type="button"
                onClick={() => { setAccountType('clinician_application'); setFieldErrors({}); }}
                elevation={0}
                sx={{ p: 1.5, textAlign: 'left', cursor: 'pointer', borderRadius: 2.5, border: '1px solid', borderColor: accountType === 'clinician_application' ? '#0b7778' : '#dce7e8', bgcolor: accountType === 'clinician_application' ? '#eef8f6' : '#fff', color: '#17383e' }}
              >
                <LocalHospitalOutlinedIcon sx={{ color: '#147b70', fontSize: 22 }} />
                <Typography variant="body2" sx={{ fontWeight: 800 }}>Doctor / clinician</Typography>
                <Typography variant="caption" sx={{ color: '#718589' }}>Apply to join Zentro</Typography>
              </Paper>
            </Box>
            {accountType === 'clinician_application' && (
              <Alert severity="info" sx={{ py: 0.5 }}>
                Applications require credential review. Signup does not grant access to patient records or clinician tools.
              </Alert>
            )}
            <TextField label="Full name" value={form.fullName} onChange={update('fullName')} required autoComplete="name" error={Boolean(fieldErrors.fullName)} helperText={fieldErrors.fullName} inputProps={{ minLength: 2, maxLength: 100 }} />
            <Stack direction="row" spacing={1.25} alignItems="flex-start">
              <TextField
                select
                label="Country code"
                value={countryCode}
                onChange={(event) => {
                  setCountryCode(event.target.value);
                  setFieldErrors((current) => ({ ...current, mobile: undefined }));
                }}
                sx={{ width: 155, flexShrink: 0 }}
              >
                {COUNTRIES.map((country) => (
                  <MenuItem key={country.code} value={country.code}>{country.flag} {country.code}</MenuItem>
                ))}
              </TextField>
              <TextField
                fullWidth
                label="Mobile number"
                type="tel"
                value={form.mobile}
                onChange={update('mobile')}
                required
                autoComplete="tel-national"
                error={Boolean(fieldErrors.mobile)}
                helperText={fieldErrors.mobile || `${selectedCountry.name} mobile number`}
                inputProps={{ inputMode: 'numeric', maxLength: 15 }}
              />
            </Stack>
            <TextField label="Email address" type="email" value={form.email} onChange={update('email')} required autoComplete="email" error={Boolean(fieldErrors.email)} helperText={fieldErrors.email} inputProps={{ maxLength: 254 }} />
            {accountType === 'clinician_application' && (
              <>
                <TextField
                  select
                  label="Professional role"
                  value={clinicianProfile.professionalRole}
                  onChange={(event) => setClinicianProfile((current) => ({ ...current, professionalRole: event.target.value as 'doctor' | 'clinician' }))}
                >
                  <MenuItem value="doctor">Doctor</MenuItem>
                  <MenuItem value="clinician">Clinician / allied health professional</MenuItem>
                </TextField>
                <TextField label="Specialty" value={clinicianProfile.specialty} onChange={(event) => { setClinicianProfile((current) => ({ ...current, specialty: event.target.value })); setFieldErrors((current) => ({ ...current, specialty: undefined })); }} required error={Boolean(fieldErrors.specialty)} helperText={fieldErrors.specialty || 'For example: General Medicine, Cardiology, Nursing'} inputProps={{ maxLength: 120 }} />
                <TextField label="Registration / licence number" value={clinicianProfile.registrationNumber} onChange={(event) => { setClinicianProfile((current) => ({ ...current, registrationNumber: event.target.value })); setFieldErrors((current) => ({ ...current, registrationNumber: undefined })); }} required error={Boolean(fieldErrors.registrationNumber)} helperText={fieldErrors.registrationNumber || 'Verified manually before clinical access is granted.'} inputProps={{ maxLength: 100 }} />
                <TextField label="Clinic, hospital, or institution" value={clinicianProfile.institution} onChange={(event) => { setClinicianProfile((current) => ({ ...current, institution: event.target.value })); setFieldErrors((current) => ({ ...current, institution: undefined })); }} required error={Boolean(fieldErrors.institution)} helperText={fieldErrors.institution} inputProps={{ maxLength: 180 }} />
                <TextField label="Years of experience" type="number" value={clinicianProfile.yearsExperience} onChange={(event) => { setClinicianProfile((current) => ({ ...current, yearsExperience: event.target.value })); setFieldErrors((current) => ({ ...current, yearsExperience: undefined })); }} required error={Boolean(fieldErrors.yearsExperience)} helperText={fieldErrors.yearsExperience} inputProps={{ min: 0, max: 60, step: 1 }} />
              </>
            )}
            <Box>
              <TextField fullWidth label="Password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={update('password')} required autoComplete="new-password" error={Boolean(fieldErrors.password)} helperText={fieldErrors.password || 'At least 10 characters with uppercase, lowercase, and a number.'} inputProps={{ maxLength: 128 }} InputProps={{ endAdornment: <InputAdornment position="end"><IconButton aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)} edge="end">{showPassword ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}</IconButton></InputAdornment> }} />
              {form.password && (
                <Box sx={{ mt: 1 }} aria-live="polite">
                  <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.6 }}>
                    <Typography variant="caption" color="text.secondary">Password strength</Typography>
                    <Typography variant="caption" sx={{ color: strength.color, fontWeight: 800 }}>{strength.label}</Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={strength.score * 25}
                    sx={{ height: 6, borderRadius: 99, bgcolor: '#e4ecee', '& .MuiLinearProgress-bar': { bgcolor: strength.color, borderRadius: 99 } }}
                  />
                </Box>
              )}
            </Box>
            <TextField label="Confirm password" type={showPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={update('confirmPassword')} required autoComplete="new-password" error={Boolean(fieldErrors.confirmPassword || (form.confirmPassword && form.password !== form.confirmPassword))} helperText={fieldErrors.confirmPassword || (form.confirmPassword && form.password !== form.confirmPassword ? 'Passwords do not match.' : '')} inputProps={{ maxLength: 128 }} />
            {accountType === 'clinician_application' && (
              <Box>
                <FormControlLabel
                  control={<Checkbox checked={clinicianProfile.declarationAccepted} onChange={(event) => { setClinicianProfile((current) => ({ ...current, declarationAccepted: event.target.checked })); setFieldErrors((current) => ({ ...current, declarationAccepted: undefined })); }} />}
                  label={<Typography variant="body2">I confirm that the professional information provided is accurate and may be verified by Zentro.</Typography>}
                />
                {fieldErrors.declarationAccepted && <Typography variant="caption" color="error" sx={{ display: 'block', ml: 1.75 }}>{fieldErrors.declarationAccepted}</Typography>}
              </Box>
            )}
          </Stack>
          <Button fullWidth type="submit" variant="contained" size="large" disabled={loading} sx={{ mt: 3, py: 1.3 }}>{loading ? <CircularProgress size={22} color="inherit" /> : accountType === 'patient' ? 'Send verification code' : 'Verify email and submit application'}</Button>
        </Box>
      ) : (
        <Box component="form" onSubmit={verifyAccount}>
          <TextField fullWidth label="Six-digit verification code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} required autoComplete="one-time-code" inputMode="numeric" inputProps={{ maxLength: 6, pattern: '[0-9]{6}', style: { letterSpacing: '.35em', fontSize: '1.2rem' } }} />
          <Button fullWidth type="submit" variant="contained" size="large" disabled={loading || otp.length !== 6} sx={{ mt: 3, py: 1.3 }}>{loading ? <CircularProgress size={22} color="inherit" /> : 'Verify and continue'}</Button>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 2 }}>
            <Button variant="text" onClick={() => setStep('details')}>Edit details</Button>
            <Button variant="text" onClick={resendCode} disabled={loading}>Resend code</Button>
          </Stack>
        </Box>
      )}
      <Typography variant="body2" sx={{ mt: 3, textAlign: 'center', color: '#687d81' }}>Already registered? <MuiLink component={Link} href="/login" underline="hover" sx={{ fontWeight: 750 }}>Sign in</MuiLink></Typography>
    </AuthShell>
  );
}
