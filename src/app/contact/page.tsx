'use client';

import { FormEvent, useState } from 'react';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import LocalHospitalOutlinedIcon from '@mui/icons-material/LocalHospitalOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import SupportAgentRoundedIcon from '@mui/icons-material/SupportAgentRounded';
import {
  Alert,
  Box,
  Button,
  Container,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
  CircularProgress,
} from '@mui/material';

const contactDetails = [
  {
    icon: <EmailOutlinedIcon />,
    title: 'Email',
    content: 'hemalrtntest@gmail.com',
  },
  {
    icon: <AccessTimeIcon />,
    title: 'Support hours',
    content: 'Monday–Friday: 9:00 AM–9:00 PM\nSaturday–Sunday: 9:00 AM–5:00 PM',
  },
  {
    icon: <LocationOnOutlinedIcon />,
    title: 'Office',
    content: '123 Healthcare Avenue\nMedical District\nInnovation City, IN 12345',
  },
];

export default function Contact() {
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ severity: 'success' | 'error'; message: string } | null>(null);

  async function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setResult(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.get('name'),
          email: data.get('email'),
          topic: data.get('topic'),
          message: data.get('message'),
        }),
      });
      const body = await response.json() as { message?: string; error?: string; reference?: string };
      if (!response.ok) throw new Error(body.error || 'Message delivery failed.');
      setResult({ severity: 'success', message: `${body.message} Reference: ${body.reference}` });
      form.reset();
    } catch (error) {
      setResult({ severity: 'error', message: error instanceof Error ? error.message : 'Message delivery failed.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Box
      component="main"
      sx={{
        minHeight: 'calc(100vh - 64px)',
        py: { xs: 4, md: 8 },
        px: 2,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          width: 420,
          height: 420,
          borderRadius: '50%',
          background: 'rgba(0, 180, 216, 0.18)',
          filter: 'blur(80px)',
          top: -180,
          right: -120,
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          width: 380,
          height: 380,
          borderRadius: '50%',
          background: 'rgba(126, 87, 194, 0.14)',
          filter: 'blur(90px)',
          bottom: -180,
          left: -120,
        }}
      />

      <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 1 }}>
        <Stack spacing={5}>
          <Stack spacing={2} alignItems="center" textAlign="center">
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                px: 2,
                py: 0.75,
                borderRadius: 99,
                bgcolor: 'rgba(255,255,255,0.62)',
                border: '1px solid rgba(0,119,182,0.18)',
                color: 'primary.main',
              }}
            >
              <SupportAgentRoundedIcon fontSize="small" />
              <Typography variant="caption" fontWeight={800} letterSpacing={0.8}>
                ZENTRO SUPPORT
              </Typography>
            </Box>
            <Typography
              component="h1"
              variant="h2"
              fontWeight={800}
              sx={{
                fontSize: { xs: '2.35rem', md: '3.75rem' },
                background: 'linear-gradient(45deg, #0077b6 20%, #00b4d8 85%)',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              How can we help?
            </Typography>
            <Typography variant="h6" color="text.secondary" sx={{ maxWidth: 680, fontWeight: 400 }}>
              Contact our support team for account, appointment, telehealth, or platform questions.
            </Typography>
          </Stack>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.15fr) minmax(320px, 0.85fr)' },
              gap: 3,
              alignItems: 'stretch',
            }}
          >
            <Paper
              elevation={0}
              sx={{
                p: { xs: 3, md: 4 },
                borderRadius: 4,
                background: 'rgba(255,255,255,0.78)',
                backdropFilter: 'blur(16px)',
                border: '1px solid rgba(255,255,255,0.7)',
                boxShadow: '0 20px 60px rgba(0, 77, 122, 0.12)',
              }}
            >
              <Stack component="form" spacing={3} onSubmit={submitContact}>
                <Box>
                  <Typography variant="h5" fontWeight={800}>Send us a message</Typography>
                  <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                    We will route your question to the appropriate support team.
                  </Typography>
                </Box>
                <TextField required fullWidth label="Name" name="name" autoComplete="name" />
                <TextField required fullWidth type="email" label="Email" name="email" autoComplete="email" />
                <TextField
                  select
                  fullWidth
                  label="What do you need help with?"
                  name="topic"
                  defaultValue="platform-support"
                  slotProps={{ select: { native: true } }}
                >
                  <option value="platform-support">Platform support</option>
                  <option value="appointment">Appointment</option>
                  <option value="telehealth">Telehealth</option>
                  <option value="account-access">Account access</option>
                  <option value="privacy">Privacy request</option>
                </TextField>
                <TextField
                  required
                  fullWidth
                  multiline
                  minRows={5}
                  label="Message"
                  name="message"
                  helperText="Do not include diagnoses, prescriptions, reports, or other sensitive health information."
                />
                {result && <Alert severity={result.severity}>{result.message}</Alert>}
                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  endIcon={<SendRoundedIcon />}
                  disabled={submitting}
                  sx={{
                    alignSelf: { xs: 'stretch', sm: 'flex-start' },
                    px: 4,
                    py: 1.25,
                    borderRadius: 99,
                    background: 'linear-gradient(90deg, #0077b6, #00b4d8)',
                  }}
                >
                  {submitting ? <><CircularProgress size={20} color="inherit" sx={{ mr: 1 }} /> Sending…</> : 'Send message'}
                </Button>
              </Stack>
            </Paper>

            <Stack spacing={3}>
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 3, md: 4 },
                  borderRadius: 4,
                  height: '100%',
                  background: 'rgba(255,255,255,0.68)',
                  backdropFilter: 'blur(16px)',
                  border: '1px solid rgba(255,255,255,0.65)',
                }}
              >
                <Typography variant="h5" fontWeight={800}>Contact information</Typography>
                <Stack divider={<Divider flexItem />} spacing={2.5} sx={{ mt: 3 }}>
                  {contactDetails.map((detail) => (
                    <Stack key={detail.title} direction="row" spacing={2} alignItems="flex-start">
                      <Box
                        sx={{
                          display: 'grid',
                          placeItems: 'center',
                          width: 42,
                          height: 42,
                          flexShrink: 0,
                          borderRadius: 2.5,
                          bgcolor: 'rgba(0,119,182,0.1)',
                          color: 'primary.main',
                        }}
                      >
                        {detail.icon}
                      </Box>
                      <Box>
                        <Typography fontWeight={750}>{detail.title}</Typography>
                        <Typography color="text.secondary" sx={{ whiteSpace: 'pre-line', mt: 0.25 }}>
                          {detail.content}
                        </Typography>
                      </Box>
                    </Stack>
                  ))}
                </Stack>
              </Paper>

              <Alert
                severity="error"
                icon={<LocalHospitalOutlinedIcon />}
                sx={{ borderRadius: 3, alignItems: 'flex-start' }}
              >
                <Typography fontWeight={800}>This form is not monitored for emergencies.</Typography>
                Contact local emergency services or go to the nearest emergency department if immediate help is needed.
              </Alert>
            </Stack>
          </Box>
        </Stack>
      </Container>
    </Box>
  );
}
