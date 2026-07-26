'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Container, Dialog, DialogActions,
  DialogContent, DialogTitle, FormControl, FormControlLabel, InputLabel, MenuItem,
  Paper, Select, Stack, TextField, Typography,
} from '@mui/material';
import FamilyRestroomOutlinedIcon from '@mui/icons-material/FamilyRestroomOutlined';
import PersonAddAltOutlinedIcon from '@mui/icons-material/PersonAddAltOutlined';

type Permission = 'appointments_manage' | 'telehealth_join' | 'consultation_history_view' | 'care_navigation_view';
interface Delegation {
  id: string; ownerUserId: string; delegateUserId?: string; invitedEmail: string;
  relationship: string; permissions: Permission[]; status: 'pending' | 'active' | 'revoked' | 'declined';
  createdAt: string;
}

const permissionLabels: Record<Permission, string> = {
  appointments_manage: 'Book and manage appointments',
  telehealth_join: 'Join telehealth sessions when invited',
  consultation_history_view: 'View consultation history and patient-visible summaries',
  care_navigation_view: 'View Dawki care-navigation status',
};
const relationships = ['Parent', 'Spouse', 'Adult child', 'Sibling', 'Caregiver', 'Trusted person'];

export default function GuardiansPage() {
  const [records, setRecords] = useState<Delegation[]>([]);
  const [currentUserId, setCurrentUserId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<{ invitedEmail: string; relationship: string; permissions: Permission[] }>({
    invitedEmail: '', relationship: '', permissions: ['appointments_manage'],
  });

  const load = useCallback(async () => {
    const response = await fetch('/api/guardians', { cache: 'no-store' });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Delegations are unavailable.');
    setRecords(body.records);
    setCurrentUserId(body.currentUserId);
  }, []);

  useEffect(() => { void load().catch((caught) => setError(caught.message)).finally(() => setLoading(false)); }, [load]);

  async function invite() {
    setBusy('invite'); setError('');
    try {
      const response = await fetch('/api/guardians', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Invitation could not be created.');
      setOpen(false); setForm({ invitedEmail: '', relationship: '', permissions: ['appointments_manage'] });
      await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Invitation could not be created.'); }
    finally { setBusy(''); }
  }

  async function action(id: string, actionName: 'accept' | 'decline' | 'revoke') {
    setBusy(id); setError('');
    try {
      const response = await fetch('/api/guardians', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action: actionName }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Action could not be completed.');
      await load();
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Action could not be completed.'); }
    finally { setBusy(''); }
  }

  const owned = records.filter((record) => record.ownerUserId === currentUserId);
  const incoming = records.filter((record) => record.ownerUserId !== currentUserId);

  return (
    <Box component="main" sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: { xs: 5, md: 8 } }}>
      <Container maxWidth="md">
        <Stack direction="row" spacing={1.5} alignItems="center"><FamilyRestroomOutlinedIcon color="primary" /><Typography variant="overline" fontWeight={850} color="primary">DELEGATED CARE</Typography></Stack>
        <Typography component="h1" variant="h2" sx={{ mt: 1, color: '#17383e', fontSize: { xs: '2rem', md: '2.8rem' } }}>Caregivers and guardians</Typography>
        <Typography sx={{ mt: 1.5, color: '#657a7e', lineHeight: 1.7 }}>Invite a trusted person and choose exactly what they may do. Access starts only after they sign in with the invited email and accept. You can revoke it at any time.</Typography>
        <Alert severity="info" sx={{ my: 3 }}>Delegates never receive unrestricted medical-record, prescription, billing, or account-security access. Every permission is explicit and server-enforced.</Alert>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {loading ? <CircularProgress /> : <Stack spacing={3}>
          <Paper elevation={0} sx={{ p: 3, border: '1px solid #dce7e8', borderRadius: 3 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
              <Box><Typography variant="h5" fontWeight={800}>People you invited</Typography><Typography color="text.secondary">{owned.filter((item) => ['pending', 'active'].includes(item.status)).length} of 3 active or pending</Typography></Box>
              <Button variant="contained" startIcon={<PersonAddAltOutlinedIcon />} onClick={() => setOpen(true)} disabled={owned.filter((item) => ['pending', 'active'].includes(item.status)).length >= 3}>Invite caregiver</Button>
            </Stack>
            <Stack spacing={2} sx={{ mt: 3 }}>
              {!owned.length && <Typography color="text.secondary">No caregiver access has been delegated.</Typography>}
              {owned.map((record) => <DelegationCard key={record.id} record={record} busy={busy === record.id} owner onAction={action} />)}
            </Stack>
          </Paper>
          {incoming.length > 0 && <Paper elevation={0} sx={{ p: 3, border: '1px solid #dce7e8', borderRadius: 3 }}>
            <Typography variant="h5" fontWeight={800}>Invitations for you</Typography>
            <Stack spacing={2} sx={{ mt: 3 }}>{incoming.map((record) => <DelegationCard key={record.id} record={record} busy={busy === record.id} onAction={action} />)}</Stack>
          </Paper>}
        </Stack>}
      </Container>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Invite a caregiver or guardian</DialogTitle>
        <DialogContent><Stack spacing={2.25} sx={{ mt: 1 }}>
          <TextField label="Their verified account email" type="email" value={form.invitedEmail} onChange={(event) => setForm({ ...form, invitedEmail: event.target.value })} required />
          <FormControl fullWidth required><InputLabel>Relationship</InputLabel><Select value={form.relationship} label="Relationship" onChange={(event) => setForm({ ...form, relationship: event.target.value })}>{relationships.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</Select></FormControl>
          <Box><Typography fontWeight={750}>Allowed actions</Typography>{(Object.keys(permissionLabels) as Permission[]).map((permission) => <FormControlLabel key={permission} control={<Checkbox checked={form.permissions.includes(permission)} onChange={(event) => setForm({ ...form, permissions: event.target.checked ? [...form.permissions, permission] : form.permissions.filter((item) => item !== permission) })} />} label={permissionLabels[permission]} />)}</Box>
          <Alert severity="warning">Do not invite a shared email address. The invited person must have their own verified Zentro account.</Alert>
        </Stack></DialogContent>
        <DialogActions><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="contained" onClick={invite} disabled={busy === 'invite' || !form.invitedEmail || !form.relationship || !form.permissions.length}>{busy === 'invite' ? 'Inviting…' : 'Create invitation'}</Button></DialogActions>
      </Dialog>
    </Box>
  );
}

function DelegationCard({ record, owner = false, busy, onAction }: { record: Delegation; owner?: boolean; busy: boolean; onAction: (id: string, action: 'accept' | 'decline' | 'revoke') => void }) {
  return <Box sx={{ p: 2.25, border: '1px solid #dce7e8', borderRadius: 2.5 }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
      <Box><Stack direction="row" spacing={1} alignItems="center"><Typography fontWeight={800}>{record.invitedEmail}</Typography><Chip size="small" label={record.status} color={record.status === 'active' ? 'success' : record.status === 'pending' ? 'warning' : 'default'} /></Stack><Typography variant="body2" color="text.secondary" sx={{ mt: .5 }}>{record.relationship} · invited {new Date(record.createdAt).toLocaleDateString()}</Typography></Box>
      {owner && ['pending', 'active'].includes(record.status) && <Button color="error" variant="outlined" disabled={busy} onClick={() => onAction(record.id, 'revoke')}>Revoke</Button>}
      {!owner && record.status === 'pending' && <Stack direction="row" spacing={1}><Button variant="contained" disabled={busy} onClick={() => onAction(record.id, 'accept')}>Accept</Button><Button color="error" disabled={busy} onClick={() => onAction(record.id, 'decline')}>Decline</Button></Stack>}
    </Stack>
    <Stack direction="row" useFlexGap flexWrap="wrap" gap={1} sx={{ mt: 2 }}>{record.permissions.map((permission) => <Chip key={permission} variant="outlined" size="small" label={permissionLabels[permission]} />)}</Stack>
  </Box>;
}
