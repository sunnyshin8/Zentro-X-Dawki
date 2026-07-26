'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Alert, Box, Button, CircularProgress, IconButton, InputAdornment, Link as MuiLink, Stack, TextField, Typography } from '@mui/material';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import AuthShell from '@/components/auth/AuthShell';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) {
        if (response.status === 429) {
          const retrySeconds = Number(response.headers.get('Retry-After') || 0);
          const retryText = retrySeconds > 0
            ? ` Try again in about ${Math.max(1, Math.ceil(retrySeconds / 60))} minute${retrySeconds > 60 ? 's' : ''}.`
            : '';
          throw new Error(`${body.error || 'Too many sign-in attempts.'}${retryText}`);
        }
        throw new Error(body.error || 'Sign in failed.');
      }
      const requested = new URLSearchParams(window.location.search).get('next');
      const destination = requested?.startsWith('/') && !requested.startsWith('//')
        ? requested
        : '/dashboard';
      window.location.replace(destination);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in with your verified Zentro account.">
      {error && <Alert severity="error" sx={{ mb: 2.5 }}>{error}</Alert>}
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={2.25}>
          <TextField label="Email address" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" inputProps={{ maxLength: 254 }} />
          <TextField
            label="Password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            autoComplete="current-password"
            inputProps={{ maxLength: 128 }}
            InputProps={{ endAdornment: <InputAdornment position="end"><IconButton aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)} edge="end">{showPassword ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}</IconButton></InputAdornment> }}
          />
        </Stack>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1.5 }}>
          <MuiLink component={Link} href="/forgot-password" underline="hover" sx={{ fontSize: '.875rem', fontWeight: 700 }}>Forgot password?</MuiLink>
        </Box>
        <Button fullWidth type="submit" variant="contained" size="large" disabled={loading} sx={{ mt: 3, py: 1.3 }}>
          {loading ? <CircularProgress size={22} color="inherit" /> : 'Sign in'}
        </Button>
      </Box>
      <Typography variant="body2" sx={{ mt: 3, textAlign: 'center', color: '#687d81' }}>
        New to Zentro? <MuiLink component={Link} href="/signup" underline="hover" sx={{ fontWeight: 750 }}>Create an account</MuiLink>
      </Typography>
    </AuthShell>
  );
}
