'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';

import type { OperationalAlert, OperationalEvent, OperationalSLIs } from '@/types/operational';

interface Snapshot {
  alerts: OperationalAlert[];
  slis: OperationalSLIs;
  reviewSource: 'available' | 'degraded';
  appointmentSource: 'available' | 'degraded';
  retrievalSource: 'available' | 'degraded' | 'not_configured';
  recentEvents: OperationalEvent[];
  recentActions: Array<{ id: string; action: string; destinationQueue: string; status: string; reason: string; createdAt: string }>;
  generatedAt: string;
  policy: { version: string; note: string };
}

function metric(value: number | null, suffix = '%') {
  return value === null ? 'No data' : `${value}${suffix}`;
}

export default function OperationalIntelligencePanel() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedAlert, setSelectedAlert] = useState<OperationalAlert | null>(null);
  const [reason, setReason] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [acting, setActing] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/operations?window=60', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Operational data is unavailable.');
      setSnapshot(data as Snapshot);
      setError('');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Operational data is unavailable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const executeAction = async () => {
    if (!selectedAlert || reason.trim().length < 5) return;
    setActing(true);
    setActionMessage('');
    try {
      const response = await fetch('/api/operations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alertId: selectedAlert.id,
          action: selectedAlert.recommendedAction,
          reason,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Action could not be recorded.');
      setActionMessage(data.action.message);
      setSelectedAlert(null);
      setReason('');
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Action could not be recorded.');
    } finally {
      setActing(false);
    }
  };

  if (loading) return <Paper elevation={0} sx={{ p: 4, border: '1px solid #dfe8e9', borderRadius: 3 }}><CircularProgress size={24} /></Paper>;
  if (!snapshot) return <Alert severity="error">{error || 'Operational data is unavailable.'}</Alert>;

  const sliCards = [
    ['Availability', metric(snapshot.slis.serviceAvailabilityPercent)],
    ['Latency p95', metric(snapshot.slis.serviceLatencyP95Ms, ' ms')],
    ['Journey completion', metric(snapshot.slis.journeyCompletionPercent)],
    ['Booking completion', metric(snapshot.slis.bookingCompletionPercent)],
    ['Abandonment', metric(snapshot.slis.abandonmentRatePercent)],
    ['Escalation rate', metric(snapshot.slis.escalationRatePercent)],
    ['Escalations in SLA', metric(snapshot.slis.escalationWithinSlaPercent)],
    ['High-risk review coverage', metric(snapshot.slis.highRiskReviewCoveragePercent)],
    ['Resolution p95', metric(snapshot.slis.resolutionTimeP95Minutes, ' min')],
    ['Satisfaction', snapshot.slis.averageSatisfaction === null ? 'No data' : `${snapshot.slis.averageSatisfaction} / 5`],
    ['Audit coverage', metric(snapshot.slis.auditCoveragePercent)],
  ];

  return (
    <Paper elevation={0} sx={{ p: { xs: 2.5, md: 3.5 }, mb: 3, border: '1px solid #dfe8e9', borderRadius: 3, bgcolor: '#fff' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
        <Box>
          <Typography variant="h6" sx={{ color: '#1b3d43', fontWeight: 800 }}>Live operational intelligence</Typography>
          <Typography variant="body2" sx={{ color: '#778b8e' }}>60-minute PHI-minimized event window · refreshes every 15 seconds</Typography>
        </Box>
        <Button startIcon={<RefreshRoundedIcon />} onClick={() => void refresh()}>Refresh</Button>
      </Stack>

      {error && <Alert severity="warning" sx={{ mt: 2 }}>{error}</Alert>}
      {snapshot.reviewSource === 'degraded' && <Alert severity="error" sx={{ mt: 2 }}>Clinical review source is unavailable. SLA coverage is incomplete.</Alert>}
      {snapshot.appointmentSource === 'degraded' && <Alert severity="warning" sx={{ mt: 2 }}>Scheduling source is unavailable. Missed-follow-up detection is incomplete.</Alert>}
      {snapshot.retrievalSource === 'degraded' && <Alert severity="warning" sx={{ mt: 2 }}>The governed retrieval health probe is failing.</Alert>}
      {actionMessage && <Alert severity="success" sx={{ mt: 2 }}>{actionMessage}</Alert>}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, 1fr)', xl: 'repeat(5, 1fr)' }, gap: 1.5, mt: 2.5 }}>
        {sliCards.map(([label, value]) => (
          <Box key={label} sx={{ p: 1.75, borderRadius: 2, bgcolor: '#f5f9f8', border: '1px solid #e0e9e8' }}>
            <Typography variant="caption" sx={{ color: '#718589' }}>{label}</Typography>
            <Typography variant="h6" sx={{ mt: 0.25, color: '#21464b', fontWeight: 800 }}>{value}</Typography>
          </Box>
        ))}
      </Box>

      <Stack spacing={1.25} sx={{ mt: 3 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <WarningAmberRoundedIcon sx={{ color: snapshot.alerts.some((alert) => alert.severity === 'critical') ? '#b23b3b' : '#a8671f' }} />
          <Typography sx={{ color: '#294a50', fontWeight: 800 }}>{snapshot.alerts.length} active operational alert{snapshot.alerts.length === 1 ? '' : 's'}</Typography>
          <Chip size="small" variant="outlined" label={`${snapshot.recentActions.filter((action) => action.status === 'OPEN').length} queued actions`} />
        </Stack>
        {snapshot.alerts.length === 0 && <Alert severity="success">No operational alert was detected in the current window.</Alert>}
        {snapshot.alerts.map((alert) => (
          <Box key={alert.id} sx={{ p: 2, border: '1px solid #e0e8e8', borderRadius: 2.5, bgcolor: alert.severity === 'critical' ? '#fff5f4' : '#fffaf1' }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1.5}>
              <Box>
                <Stack direction="row" spacing={1} alignItems="center"><Chip size="small" color={alert.severity === 'critical' ? 'error' : 'warning'} label={alert.severity} /><Typography sx={{ color: '#294a50', fontWeight: 750 }}>{alert.title}</Typography></Stack>
                <Typography variant="body2" sx={{ mt: 0.75, color: '#63797d' }}>{alert.detail}</Typography>
                {alert.correlationId && <Typography variant="caption" sx={{ color: '#89999c' }}>Trace {alert.correlationId}</Typography>}
              </Box>
              <Button variant="outlined" color={alert.severity === 'critical' ? 'error' : 'primary'} onClick={() => { setSelectedAlert(alert); setActionMessage(''); }}>
                {alert.recommendedAction.replaceAll('_', ' ')}
              </Button>
            </Stack>
          </Box>
        ))}
      </Stack>

      {selectedAlert && (
        <Box sx={{ mt: 2.5, p: 2.25, borderRadius: 2.5, border: '1px solid #bdd8d4', bgcolor: '#f2f8f7' }}>
          <Typography sx={{ color: '#21464b', fontWeight: 800 }}>Confirm bounded action: {selectedAlert.recommendedAction.replaceAll('_', ' ')}</Typography>
          <Typography variant="body2" sx={{ mt: 0.5, color: '#647c7f' }}>A reason is mandatory. No medical decision or stored clinical payload will be replayed.</Typography>
          <TextField fullWidth multiline minRows={2} label="Operator reason" value={reason} onChange={(event) => setReason(event.target.value)} sx={{ mt: 1.5 }} />
          <Stack direction="row" spacing={1.25} sx={{ mt: 1.5 }}><Button variant="contained" disabled={acting || reason.trim().length < 5} onClick={() => void executeAction()}>{acting ? <CircularProgress size={20} color="inherit" /> : 'Record action'}</Button><Button onClick={() => { setSelectedAlert(null); setReason(''); }}>Cancel</Button></Stack>
        </Box>
      )}

      <Typography variant="caption" sx={{ display: 'block', mt: 2.5, color: '#829497' }}>{snapshot.policy.note} Policy {snapshot.policy.version}.</Typography>
    </Paper>
  );
}
