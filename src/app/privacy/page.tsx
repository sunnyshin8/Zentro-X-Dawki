'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Container, Paper, Stack, Typography } from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';

interface ConsentRecord {
  id: string;
  purpose: 'care_navigation' | 'telehealth' | 'communications' | 'communications_email' | 'communications_sms' | 'communications_whatsapp' | 'health_document_storage_and_review';
  policyVersion: string;
  status: 'granted' | 'withdrawn';
  occurredAt: string;
}

interface PrivacyRequest {
  id: string;
  requestType: 'access' | 'correction' | 'erasure';
  status: string;
  dueAt: string;
  createdAt: string;
}

const purposes = [
  { id: 'care_navigation' as const, title: 'Care navigation', description: 'Structured intake, safety screening, appointment handoff, and clinician escalation.' },
  { id: 'telehealth' as const, title: 'Telehealth', description: 'Video consultation setup and doctor verification connected to a Dawki journey.' },
  { id: 'communications_email' as const, title: 'Email appointment alerts', description: 'PHI-minimized appointment and follow-up alerts by email. Medical details remain inside the authenticated portal. No marketing permission is implied.' },
  { id: 'health_document_storage_and_review' as const, title: 'Health-document storage and clinical review', description: 'Store uploaded prescriptions or reports privately and make them available to authorized clinicians for verification. Uploads never train Dawki or change its safety routing automatically.' },
];

export default function PrivacyPage() {
  const [records, setRecords] = useState<ConsentRecord[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [consentResponse, requestResponse] = await Promise.all([
      fetch('/api/consent', { cache: 'no-store' }),
      fetch('/api/privacy/requests', { cache: 'no-store' }),
    ]);
    if (!consentResponse.ok || !requestResponse.ok) throw new Error('Privacy controls are unavailable.');
    const consentBody = await consentResponse.json() as { records: ConsentRecord[] };
    const requestBody = await requestResponse.json() as { requests: PrivacyRequest[] };
    setRecords(consentBody.records);
    setPrivacyRequests(requestBody.requests);
  }, []);

  useEffect(() => {
    void load().catch((caught) => setError(caught instanceof Error ? caught.message : 'Consent history is unavailable.')).finally(() => setLoading(false));
  }, [load]);

  async function update(purpose: ConsentRecord['purpose'], action: 'grant' | 'withdraw') {
    setBusy(purpose);
    setError('');
    try {
      const response = await fetch('/api/consent', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purpose, action, policyVersion: 'dawki-privacy-v1' }),
      });
      if (!response.ok) throw new Error('Consent preference could not be saved.');
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Consent preference could not be saved.');
    } finally { setBusy(null); }
  }

  async function createRequest(requestType: PrivacyRequest['requestType']) {
    setBusy(`privacy-${requestType}`);
    setError('');
    try {
      const response = await fetch('/api/privacy/requests', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestType, policyVersion: 'dawki-data-rights-v1' }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Privacy request could not be recorded.');
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Privacy request could not be recorded.');
    } finally { setBusy(null); }
  }

  return (
    <Box component="main" sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: { xs: 5, md: 8 } }}>
      <Container maxWidth="md">
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
          <LockOutlinedIcon sx={{ color: '#0b6f73' }} />
          <Typography variant="overline" sx={{ color: '#0b6f73', fontWeight: 850, letterSpacing: '.1em' }}>PRIVACY CONTROLS</Typography>
        </Stack>
        <Typography variant="h2" component="h1" sx={{ color: '#17383e', fontSize: { xs: '2rem', md: '2.7rem' } }}>Consent and purposes</Typography>
        <Typography sx={{ mt: 1.5, mb: 4, color: '#657a7e', lineHeight: 1.7 }}>Review what each permission enables. Withdrawing a permission is recorded immediately and prevents new processing for that purpose.</Typography>
        {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}
        {loading ? <CircularProgress /> : (
          <Stack spacing={2}>
            {purposes.map((purpose) => {
              const latest = records.find((record) => record.purpose === purpose.id);
              const active = latest?.status === 'granted';
              return (
                <Paper key={purpose.id} elevation={0} sx={{ p: 3, border: '1px solid #dce7e8', borderRadius: 3 }}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
                    <Box>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Typography variant="h6" sx={{ color: '#1d4147', fontWeight: 750 }}>{purpose.title}</Typography>
                        <Chip label={active ? 'Granted' : 'Not granted'} size="small" color={active ? 'success' : 'default'} />
                      </Stack>
                      <Typography sx={{ mt: 1, color: '#6a7e82', lineHeight: 1.6 }}>{purpose.description}</Typography>
                      {latest && <Typography variant="caption" sx={{ display: 'block', mt: 1, color: '#8a999c' }}>Last updated {new Date(latest.occurredAt).toLocaleString()}</Typography>}
                    </Box>
                    <Button variant={active ? 'outlined' : 'contained'} color={active ? 'error' : 'primary'} disabled={busy === purpose.id} onClick={() => update(purpose.id, active ? 'withdraw' : 'grant')} sx={{ alignSelf: { sm: 'center' }, minWidth: 110 }}>
                      {busy === purpose.id ? <CircularProgress size={20} color="inherit" /> : active ? 'Withdraw' : 'Grant'}
                    </Button>
                  </Stack>
                </Paper>
              );
            })}
            <Paper elevation={0} sx={{ mt: 2, p: 3, border: '1px solid #dce7e8', borderRadius: 3 }}>
              <Typography variant="h5" sx={{ color: '#1d4147', fontWeight: 780 }}>Your data rights</Typography>
              <Typography sx={{ mt: 1, color: '#6a7e82', lineHeight: 1.6 }}>
                Download the Zentro-managed portion of your data or create a tracked access, correction, or erasure request.
                Erasure requires identity verification and may exclude records that the clinic must retain by law.
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ mt: 2 }}>
                <Button variant="contained" component="a" href="/api/privacy/export">Download JSON export</Button>
                <Button variant="outlined" disabled={busy === 'privacy-access'} onClick={() => void createRequest('access')}>Request full access</Button>
                <Button variant="outlined" disabled={busy === 'privacy-correction'} onClick={() => void createRequest('correction')}>Request correction</Button>
                <Button color="error" variant="outlined" disabled={busy === 'privacy-erasure'} onClick={() => void createRequest('erasure')}>Request erasure</Button>
              </Stack>
              {privacyRequests.length > 0 && (
                <Stack spacing={1} sx={{ mt: 2.5 }}>
                  <Typography fontWeight={750} color="primary.dark">Request history</Typography>
                  {privacyRequests.map((request) => (
                    <Stack key={request.id} direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={0.5} sx={{ p: 1.5, bgcolor: '#f5f8f8', borderRadius: 2 }}>
                      <Typography sx={{ textTransform: 'capitalize' }}>{request.requestType} · {request.status.replaceAll('_', ' ').toLowerCase()}</Typography>
                      <Typography variant="caption" color="text.secondary">Target response by {new Date(request.dueAt).toLocaleDateString()}</Typography>
                    </Stack>
                  ))}
                </Stack>
              )}
            </Paper>
          </Stack>
        )}
      </Container>
    </Box>
  );
}
