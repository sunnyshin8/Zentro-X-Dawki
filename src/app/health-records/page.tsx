'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Container, FormControl, FormControlLabel,
  InputLabel, MenuItem, Paper, Select, Stack, TextField, Typography,
} from '@mui/material';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';

type DocumentType = 'prescription_current' | 'prescription_historical' | 'cbc_report' | 'lipid_profile'
  | 'other_lab_report' | 'discharge_summary' | 'other_health_record';
interface HealthRecord {
  id: string; documentType: DocumentType; originalFilename: string; reportDate?: string;
  mimeType: string; sizeBytes: number; status: 'pending_review' | 'verified' | 'rejected';
  reviewNote?: string; createdAt: string; securityStatus: string;
}
interface Stats {
  total: number; pendingReview: number; verified: number; currentPrescriptions: number;
  historicalPrescriptions: number; cbcReports: number; lipidProfiles: number; otherLabReports: number;
}

const labels: Record<DocumentType, string> = {
  prescription_current: 'Current prescription', prescription_historical: 'Older prescription',
  cbc_report: 'CBC blood-test report', lipid_profile: 'Lipid profile', other_lab_report: 'Other lab report',
  discharge_summary: 'Discharge summary', other_health_record: 'Other health record',
};
const emptyStats: Stats = { total: 0, pendingReview: 0, verified: 0, currentPrescriptions: 0,
  historicalPrescriptions: 0, cbcReports: 0, lipidProfiles: 0, otherLabReports: 0 };

export default function HealthRecordsPage() {
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [documentType, setDocumentType] = useState<DocumentType>('cbc_report');
  const [reportDate, setReportDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    const response = await fetch('/api/health-records', { cache: 'no-store' });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Health records are unavailable.');
    setRecords(body.records); setStats(body.stats);
  }, []);
  useEffect(() => { void load().catch((error) => setMessage({ severity: 'error', text: error.message })).finally(() => setLoading(false)); }, [load]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || !consent) {
      setMessage({ severity: 'error', text: 'Choose a file and confirm storage and clinician-review consent.' }); return;
    }
    setBusy(true); setMessage(null);
    try {
      const form = new FormData();
      form.set('file', file); form.set('documentType', documentType);
      if (reportDate) form.set('reportDate', reportDate);
      form.set('consentConfirmed', 'true'); form.set('consentPolicyVersion', 'health-document-consent-v1');
      const response = await fetch('/api/health-records', { method: 'POST', body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Upload failed.');
      setFile(null); setReportDate(''); setConsent(false);
      const input = document.getElementById('health-document-file') as HTMLInputElement | null;
      if (input) input.value = '';
      setMessage({ severity: 'success', text: 'Document stored privately and added to clinician review.' });
      await load();
    } catch (error) {
      setMessage({ severity: 'error', text: error instanceof Error ? error.message : 'Upload failed.' });
    } finally { setBusy(false); }
  }

  const cards = [
    ['Verified records', stats.verified], ['Pending review', stats.pendingReview],
    ['Current prescriptions', stats.currentPrescriptions], ['Older prescriptions', stats.historicalPrescriptions],
    ['CBC reports', stats.cbcReports], ['Lipid profiles', stats.lipidProfiles],
  ];
  return (
    <Box component="main" sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: { xs: 5, md: 7 } }}>
      <Container maxWidth="lg">
        <Typography variant="overline" sx={{ color: '#147b70', fontWeight: 850, letterSpacing: '.11em' }}>PRIVATE HEALTH RECORDS</Typography>
        <Typography variant="h2" component="h1" sx={{ color: '#17383e', fontSize: { xs: '2rem', md: '2.7rem' } }}>Documents and reports</Typography>
        <Typography sx={{ mt: 1, color: '#657a7e', maxWidth: 760 }}>Keep prescriptions and laboratory reports connected to your account for authorized clinician review.</Typography>
        <Alert severity="info" sx={{ mt: 3 }}>Uploaded documents do not train Dawki, produce diagnoses, or change safety routing. Only clinician-verified categories contribute to the counts below.</Alert>
        <Alert severity="warning" sx={{ mt: 1.5 }}>Prototype uploads are byte-signature validated but not malware-scanned. Production upload is disabled until approved scanning and encrypted storage are connected.</Alert>
        {message && <Alert severity={message.severity} sx={{ mt: 2 }}>{message.text}</Alert>}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,1fr)', lg: 'repeat(3,1fr)' }, gap: 2, mt: 3 }}>
          {cards.map(([label, value]) => <Paper key={String(label)} elevation={0} sx={{ p: 2.5, border: '1px solid #dfe8e9', borderRadius: 3 }}>
            <Typography variant="h4" sx={{ color: '#17383e', fontWeight: 800 }}>{value}</Typography>
            <Typography sx={{ color: '#61777b' }}>{label}</Typography>
          </Paper>)}
        </Box>

        <Paper component="form" onSubmit={submit} elevation={0} sx={{ mt: 3, p: { xs: 2.5, md: 3.5 }, border: '1px solid #dfe8e9', borderRadius: 3 }}>
          <Stack direction="row" spacing={1.25} alignItems="center"><CloudUploadOutlinedIcon color="primary" /><Typography variant="h5" fontWeight={780}>Upload a health document</Typography></Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2, mt: 2.5 }}>
            <FormControl fullWidth><InputLabel>Document type</InputLabel><Select label="Document type" value={documentType} onChange={(event) => setDocumentType(event.target.value as DocumentType)}>
              {Object.entries(labels).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </Select></FormControl>
            <TextField label="Report or prescription date (optional)" type="date" value={reportDate} onChange={(event) => setReportDate(event.target.value)} InputLabelProps={{ shrink: true }} inputProps={{ max: new Date().toISOString().slice(0, 10) }} />
          </Box>
          <Button component="label" variant="outlined" startIcon={<DescriptionOutlinedIcon />} sx={{ mt: 2.5 }}>
            {file ? file.name : 'Choose PDF, JPEG, or PNG'}
            <input id="health-document-file" hidden type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => setFile(event.target.files?.[0] || null)} />
          </Button>
          <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 1 }}>Maximum 10 MB. Password-protected or unclear documents may be rejected by the reviewer.</Typography>
          <FormControlLabel sx={{ mt: 2, alignItems: 'flex-start' }} control={<Checkbox checked={consent} onChange={(event) => setConsent(event.target.checked)} />}
            label="I consent to private storage of this document and access by authorized clinicians for review. I can withdraw future sharing in Privacy controls." />
          <Button type="submit" variant="contained" disabled={busy || !file || !consent} sx={{ mt: 1.5, minWidth: 170 }}>{busy ? <CircularProgress size={22} color="inherit" /> : 'Upload securely'}</Button>
        </Paper>

        <Paper elevation={0} sx={{ mt: 3, p: { xs: 2.5, md: 3.5 }, border: '1px solid #dfe8e9', borderRadius: 3 }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 2 }}><FactCheckOutlinedIcon color="primary" /><Typography variant="h5" fontWeight={780}>My uploaded records</Typography></Stack>
          {loading ? <CircularProgress /> : records.length === 0 ? <Alert severity="info">No documents uploaded yet.</Alert> : <Stack spacing={1.5}>
            {records.map((record) => <Box key={record.id} sx={{ p: 2, bgcolor: '#f7faf9', border: '1px solid #e0e9e8', borderRadius: 2 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
                <Box><Typography fontWeight={750} color="primary.dark">{labels[record.documentType]}</Typography><Typography variant="body2" color="text.secondary">{record.originalFilename} · {(record.sizeBytes / 1024).toFixed(1)} KB{record.reportDate ? ` · ${new Date(`${record.reportDate}T00:00:00`).toLocaleDateString()}` : ''}</Typography></Box>
                <Stack direction="row" spacing={1} alignItems="center"><Chip size="small" label={record.status.replaceAll('_', ' ')} color={record.status === 'verified' ? 'success' : record.status === 'rejected' ? 'error' : 'warning'} /><Button size="small" href={`/api/health-records/${record.id}/file`}>Download</Button></Stack>
              </Stack>
              {record.reviewNote && <Typography variant="body2" sx={{ mt: 1, color: '#5e7478' }}>Reviewer note: {record.reviewNote}</Typography>}
            </Box>)}
          </Stack>}
        </Paper>
      </Container>
    </Box>
  );
}

