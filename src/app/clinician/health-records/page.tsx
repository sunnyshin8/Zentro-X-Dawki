'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Container, Paper, Stack, TextField, Typography } from '@mui/material';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';

interface HealthRecord {
  id: string; ownerUserId: string; documentType: string; originalFilename: string; reportDate?: string;
  sizeBytes: number; status: 'pending_review' | 'verified' | 'rejected'; createdAt: string;
}

export default function ClinicianHealthRecordsPage() {
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const response = await fetch('/api/health-records/review', { cache: 'no-store' });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Document review queue is unavailable.');
    setRecords(body.records);
  }, []);
  useEffect(() => { void load().catch((caught) => setError(caught.message)).finally(() => setLoading(false)); }, [load]);
  async function review(id: string, status: 'verified' | 'rejected') {
    const reviewNote = notes[id]?.trim() || '';
    if (reviewNote.length < 10) { setError('Enter a review note of at least 10 characters.'); return; }
    setBusy(id); setError('');
    try {
      const response = await fetch('/api/health-records/review', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status, reviewNote }) });
      const body = await response.json(); if (!response.ok) throw new Error(body.error || 'Review could not be saved.');
      await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Review could not be saved.'); }
    finally { setBusy(null); }
  }
  return <Box component="main" sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: 6 }}><Container maxWidth="lg"><Stack direction="row" spacing={1.5} alignItems="center"><FactCheckOutlinedIcon color="primary" /><Typography variant="overline" color="primary" fontWeight={850}>CLINICAL DOCUMENT REVIEW</Typography></Stack>
    <Typography variant="h2" component="h1" sx={{ color: '#17383e', fontSize: { xs: '2rem', md: '2.7rem' } }}>Uploaded health records</Typography>
    <Alert severity="warning" sx={{ mt: 2 }}>Review the original document. Classification is user-supplied and not an AI interpretation. Do not verify unreadable or suspicious files.</Alert>
    {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
    <Stack spacing={2} sx={{ mt: 3 }}>{loading ? <CircularProgress /> : records.length === 0 ? <Alert severity="info">No consented documents are awaiting review.</Alert> : records.map((record) => <Paper key={record.id} elevation={0} sx={{ p: 3, border: '1px solid #dfe8e9', borderRadius: 3 }}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}><Box><Stack direction="row" spacing={1}><Typography variant="h6" fontWeight={750}>{record.documentType.replaceAll('_', ' ')}</Typography><Chip size="small" label={record.status.replaceAll('_', ' ')} color="warning" /></Stack><Typography variant="body2" color="text.secondary">Patient reference {record.ownerUserId} · {record.originalFilename} · {(record.sizeBytes / 1024).toFixed(1)} KB</Typography></Box><Button variant="outlined" href={`/api/health-records/${record.id}/file`}>Download original</Button></Stack>
      <TextField fullWidth multiline minRows={2} label="Clinical review note" value={notes[record.id] || ''} onChange={(event) => setNotes((current) => ({ ...current, [record.id]: event.target.value }))} helperText="Record what was checked. Do not copy unnecessary sensitive details." sx={{ mt: 2 }} />
      <Stack direction="row" spacing={1.25} sx={{ mt: 2 }}><Button variant="contained" color="success" disabled={busy === record.id} onClick={() => void review(record.id, 'verified')}>Verify category</Button><Button variant="outlined" color="error" disabled={busy === record.id} onClick={() => void review(record.id, 'rejected')}>Reject</Button></Stack>
    </Paper>)}</Stack>
  </Container></Box>;
}
