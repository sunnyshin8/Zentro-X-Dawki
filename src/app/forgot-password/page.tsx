'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, CircularProgress, Link as MuiLink, Stack, TextField, Typography } from '@mui/material';
import AuthShell from '@/components/auth/AuthShell';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [developmentOtp, setDevelopmentOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function requestCode(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      const body = await response.json() as { error?: string; developmentOtp?: string };
      if (!response.ok) throw new Error(body.error || 'Could not request a reset code.');
      setDevelopmentOtp(body.developmentOtp || '');
      setStep('reset');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not request a reset code.');
    } finally {
      setLoading(false);
    }
  }

  async function resetPassword(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) return setError('Passwords do not match.');
    setLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, otp, password }) });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || 'Password reset failed.');
      router.replace('/login?reset=success');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Password reset failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Reset your password" subtitle={step === 'request' ? 'We will send a one-time code to your verified email.' : `Enter the code sent to ${email} and choose a new password.`}>
      {error && <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>}
      {developmentOtp && step === 'reset' && <Alert severity="info" sx={{ mb: 2.5 }}>Development code: <strong>{developmentOtp}</strong></Alert>}
      {step === 'request' ? (
        <Box component="form" onSubmit={requestCode}>
          <TextField fullWidth label="Email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" inputProps={{ maxLength: 254 }} />
          <Button fullWidth type="submit" variant="contained" size="large" disabled={loading} sx={{ mt: 3, py: 1.3 }}>{loading ? <CircularProgress size={22} color="inherit" /> : 'Send reset code'}</Button>
        </Box>
      ) : (
        <Box component="form" onSubmit={resetPassword}>
          <Stack spacing={2}>
            <TextField label="Six-digit reset code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} required autoComplete="one-time-code" inputMode="numeric" inputProps={{ maxLength: 6, pattern: '[0-9]{6}' }} />
            <TextField label="New password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="new-password" helperText="At least 10 characters with uppercase, lowercase, and a number." inputProps={{ maxLength: 128 }} />
            <TextField label="Confirm new password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required autoComplete="new-password" inputProps={{ maxLength: 128 }} />
          </Stack>
          <Button fullWidth type="submit" variant="contained" size="large" disabled={loading || otp.length !== 6} sx={{ mt: 3, py: 1.3 }}>{loading ? <CircularProgress size={22} color="inherit" /> : 'Reset password'}</Button>
        </Box>
      )}
      <Typography variant="body2" sx={{ mt: 3, textAlign: 'center', color: '#687d81' }}><MuiLink component={Link} href="/login" underline="hover" sx={{ fontWeight: 750 }}>Back to sign in</MuiLink></Typography>
    </AuthShell>
  );
}
