'use client';

import { useState, useEffect } from 'react';
import {
  Container,
  Paper,
  Typography,
  Box,
  Tabs,
  Tab,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Alert,
  Checkbox,
  CircularProgress,
  FormControlLabel,
} from '@mui/material';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PersonIcon from '@mui/icons-material/Person';
import NotesIcon from '@mui/icons-material/Notes';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import { styled } from '@mui/material/styles';

// Styled components
const AppointmentCard = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(3),
  marginBottom: theme.spacing(2),
  border: '1px solid #dce7e8',
  borderRadius: 16,
  position: 'relative',
  boxShadow: '0 8px 24px rgba(23, 56, 62, 0.06)',
  backgroundColor: '#fff',
  transition: 'border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease',
  '&:hover': {
    borderColor: '#b9d4d3',
    boxShadow: '0 12px 30px rgba(23, 56, 62, 0.09)',
    transform: 'translateY(-1px)',
  },
}));

// Import Grid2 instead of Grid for better TypeScript support


const StatusChip = styled(Chip)<{ status: string }>(({ theme, status }) => {
  const colors = {
    upcoming: theme.palette.info.main,
    completed: theme.palette.success.main,
    cancelled: theme.palette.error.main,
    'in-progress': theme.palette.warning.main,
  };
  return {
    position: 'absolute',
    top: theme.spacing(3),
    right: theme.spacing(3),
    backgroundColor: colors[status as keyof typeof colors],
    color: theme.palette.common.white,
  };
});

// Types
interface Appointment {
  id: string;
  date: string;
  time: string;
  doctorName: string;
  department: string;
  location: string;
  status: 'upcoming' | 'completed' | 'cancelled' | 'in-progress';
  notes?: string;
  followUp?: boolean;
}

interface ApiAppointment {
  appointmentId?: string;
  id?: string;
  date: string;
  time: string;
  clinician?: string;
  doctorName?: string;
  department?: string;
  type?: string;
  location?: string;
  patientCity?: string;
  status: string;
  notes?: string;
}

function statusFromApi(status: string): Appointment['status'] {
  if (status === 'Completed') return 'completed';
  if (status === 'Cancelled') return 'cancelled';
  return 'upcoming';
}

function normalizeAppointment(appointment: ApiAppointment): Appointment {
  return {
    id: appointment.appointmentId || appointment.id || '',
    date: appointment.date,
    time: appointment.time,
    doctorName: appointment.clinician || appointment.doctorName || 'Zentro Clinician',
    department: appointment.department || appointment.type || 'General Medicine',
    location: appointment.location || appointment.patientCity || 'Zentro Care Hub',
    status: statusFromApi(appointment.status),
    notes: appointment.notes,
    followUp: appointment.status === 'Completed' && appointment.type?.includes('Follow-up'),
  };
}

export default function AppointmentsPage() {
  const [tabValue, setTabValue] = useState(0);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [newAppointment, setNewAppointment] = useState({
    doctorName: '',
    department: '',
    date: '',
    time: '',
    notes: '',
  });

  useEffect(() => {
    fetchAppointments();
  }, []);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/clinician/appointments?filter=all&limit=100', {
        cache: 'no-store',
      });

      if (!response.ok) {
        throw new Error('Failed to load appointments');
      }

      const data = await response.json();
      const apiAppointments = (data.appointments || []) as ApiAppointment[];
      setAppointments(apiAppointments.map(normalizeAppointment));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load appointments');
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setNewAppointment(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/clinician/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newAppointment,
          clinician: newAppointment.doctorName,
          type: newAppointment.department || 'Consultation',
          patientId: 'PAT-SELF',
          patientName: 'Current Patient',
          patientAge: 0,
          actorId: 'PAT-SELF',
          emailReminderConsent: emailAlerts,
        }),
      });

      if (!response.ok) {
        throw new Error('Scheduling service is unavailable');
      }

      const data = await response.json();
      setAppointments(prev => [normalizeAppointment(data.appointment as ApiAppointment), ...prev]);
      setOpenDialog(false);
      setNewAppointment({
        doctorName: '',
        department: '',
        date: '',
        time: '',
        notes: '',
      });
      setError(null);
      setNotice(data.notification?.delivered
        ? 'Appointment booked. A privacy-safe email alert was sent.'
        : data.notification?.reason === 'consent_required'
          ? 'Appointment booked. Email alerts are off; you can enable them in Privacy controls.'
          : 'Appointment booked. Email delivery is temporarily unavailable.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to schedule appointment');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    try {
      setLoading(true);
      const response = await fetch('/api/clinician/appointments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointmentId,
          reason: 'Cancelled by patient from Zentro appointments portal',
          actorId: 'PAT-SELF',
        }),
      });

      if (!response.ok) {
        throw new Error('Cancellation service is unavailable');
      }

      const data = await response.json();
      const cancelled = normalizeAppointment(data.appointment as ApiAppointment);
      setAppointments(prev => prev.map(appointment => appointment.id === appointmentId ? cancelled : appointment));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel appointment');
    } finally {
      setLoading(false);
    }
  };

  const filteredAppointments = appointments.filter(appointment => {
    if (tabValue === 0) return appointment.status === 'upcoming';
    if (tabValue === 1) return appointment.status === 'completed';
    return appointment.status === 'cancelled';
  });

  return (
    <Box sx={{
      minHeight: 'calc(100vh - 72px)',
      bgcolor: '#f4f8f8',
      py: { xs: 4, md: 6 },
    }}>
      <Container maxWidth="lg">
        <Box sx={{
          mb: 4,
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', sm: 'center' },
          gap: 2,
        }}>
          <Box>
            <Typography variant="h3" component="h1" sx={{
              color: '#17383e',
              fontWeight: 850,
              fontSize: { xs: '2rem', md: '2.6rem' },
              letterSpacing: '-0.035em',
            }}>
              My appointments
            </Typography>
            <Typography sx={{ mt: 0.75, color: '#667d81', fontSize: { xs: '.95rem', md: '1.05rem' } }}>
              Schedule care, review upcoming visits, and manage your appointment history.
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<CalendarMonthIcon />}
            onClick={() => setOpenDialog(true)}
            sx={{
              bgcolor: '#0b7476',
              color: '#fff',
              borderRadius: 2.5,
              px: 2.5,
              py: 1.25,
              fontWeight: 750,
              boxShadow: '0 8px 20px rgba(11, 116, 118, .18)',
              '&:hover': { bgcolor: '#075f62' },
            }}
          >
            Schedule appointment
          </Button>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}
        {notice && <Alert severity="success" onClose={() => setNotice(null)} sx={{ mb: 3 }}>{notice}</Alert>}

        <Paper elevation={0} sx={{
          overflow: 'hidden',
          border: '1px solid #dce7e8',
          borderRadius: 4,
          bgcolor: '#fff',
          boxShadow: '0 18px 46px rgba(23, 56, 62, .08)',
        }}>
          <Box sx={{ borderBottom: '1px solid #e2ebec', px: { xs: 1, sm: 3 } }}>
            <Tabs
              value={tabValue}
              onChange={handleTabChange}
              variant="scrollable"
              scrollButtons={false}
              sx={{
                minHeight: 60,
                '& .MuiTab-root': {
                  minHeight: 60,
                  color: '#607579',
                  fontWeight: 700,
                  textTransform: 'none',
                },
                '& .Mui-selected': { color: '#086d70 !important' },
                '& .MuiTabs-indicator': { bgcolor: '#0b7476', height: 3 },
              }}
            >
              <Tab label="Upcoming" />
              <Tab label="Past appointments" />
              <Tab label="Cancelled" />
            </Tabs>
          </Box>

          <Box sx={{ p: { xs: 2.5, sm: 4 } }}>
            {loading && appointments.length === 0 ? (
              <Box sx={{ minHeight: 300, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
                <Box>
                  <CircularProgress size={34} sx={{ color: '#0b7476', mb: 2 }} />
                  <Typography sx={{ color: '#526b70', fontWeight: 650 }}>
                    Loading your appointments…
                  </Typography>
                </Box>
              </Box>
            ) : filteredAppointments.length === 0 ? (
              <Box sx={{ minHeight: 300, display: 'grid', placeItems: 'center', textAlign: 'center', px: 2 }}>
                <Box>
                  <Box sx={{
                    width: 64,
                    height: 64,
                    mx: 'auto',
                    mb: 2,
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: 3,
                    bgcolor: '#eaf4f3',
                    color: '#0b7476',
                  }}>
                    <CalendarMonthIcon sx={{ fontSize: 34 }} />
                  </Box>
                  <Typography variant="h6" sx={{ color: '#17383e', fontWeight: 750 }}>
                    No appointments found
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.75, color: '#697f83' }}>
                    {tabValue === 0 ? "You don't have any upcoming appointments." :
                      tabValue === 1 ? "You haven't had any past appointments." :
                        "You don't have any cancelled appointments."}
                  </Typography>
                  {tabValue === 0 && (
                    <Button
                      variant="outlined"
                      startIcon={<CalendarMonthIcon />}
                      onClick={() => setOpenDialog(true)}
                      sx={{
                        mt: 3,
                        borderColor: '#86b9b6',
                        color: '#086d70',
                        borderRadius: 2.5,
                        fontWeight: 700,
                        '&:hover': { borderColor: '#0b7476', bgcolor: '#f0f8f7' },
                      }}
                    >
                      Book your first appointment
                    </Button>
                  )}
                </Box>
              </Box>
            ) : (
              filteredAppointments.map((appointment) => (
                <AppointmentCard key={appointment.id}>
            <StatusChip
              label={appointment.status}
              status={appointment.status}
            />
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
              <Box sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <PersonIcon sx={{ mr: 1, color: 'primary.main' }} />
                  <Typography variant="h6">
                    {appointment.doctorName}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {appointment.department}
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <LocationOnIcon sx={{ mr: 1, fontSize: 20, color: 'text.secondary' }} />
                  <Typography variant="body2" color="text.secondary">
                    {appointment.location}
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <CalendarMonthIcon sx={{ mr: 1, fontSize: 20, color: 'text.secondary' }} />
                  <Typography variant="body2" color="text.secondary">
                    {new Date(appointment.date).toLocaleDateString()}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <AccessTimeIcon sx={{ mr: 1, fontSize: 20, color: 'text.secondary' }} />
                  <Typography variant="body2" color="text.secondary">
                    {appointment.time}
                  </Typography>
                </Box>
                {appointment.notes && (
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <NotesIcon sx={{ mr: 1, fontSize: 20, color: 'text.secondary' }} />
                    <Typography variant="body2" color="text.secondary">
                      {appointment.notes}
                    </Typography>
                  </Box>
                )}
              </Box>
            </Box>
            {appointment.followUp && (
              <Alert severity="info" sx={{ mt: 2 }}>
                Follow-up appointment recommended. Please schedule your next visit.
              </Alert>
            )}
            {appointment.status === 'upcoming' && (
              <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="outlined"
                  color="error"
                  onClick={() => handleCancelAppointment(appointment.id)}
                  disabled={loading}
                >
                  Cancel Appointment
                </Button>
              </Box>
            )}
                </AppointmentCard>
              ))
            )}
          </Box>
        </Paper>

      <Dialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3.5 } }}
      >
        <DialogTitle>Schedule New Appointment</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            select
            label="Doctor"
            name="doctorName"
            value={newAppointment.doctorName}
            onChange={handleInputChange}
            margin="normal"
            required
          >
            <MenuItem value="Dr. Sarah Chen">Dr. Sarah Chen - General Medicine</MenuItem>
            <MenuItem value="Dr. Michael Brown">Dr. Michael Brown - Cardiology</MenuItem>
            <MenuItem value="Dr. Emily Wilson">Dr. Emily Wilson - Dermatology</MenuItem>
          </TextField>
          <TextField
            fullWidth
            select
            label="Department"
            name="department"
            value={newAppointment.department}
            onChange={handleInputChange}
            margin="normal"
            required
          >
            <MenuItem value="General Medicine">General Medicine</MenuItem>
            <MenuItem value="Cardiology">Cardiology</MenuItem>
            <MenuItem value="Dermatology">Dermatology</MenuItem>
          </TextField>
          <TextField
            fullWidth
            label="Date"
            name="date"
            type="date"
            value={newAppointment.date}
            onChange={handleInputChange}
            margin="normal"
            required
            inputProps={{ min: new Date().toISOString().slice(0, 10) }}
            InputLabelProps={{
              shrink: true,
            }}
          />
          <TextField
            fullWidth
            label="Time"
            name="time"
            type="time"
            value={newAppointment.time}
            onChange={handleInputChange}
            margin="normal"
            required
            InputLabelProps={{
              shrink: true,
            }}
          />
          <TextField
            fullWidth
            label="Notes"
            name="notes"
            value={newAppointment.notes}
            onChange={handleInputChange}
            margin="normal"
            multiline
            rows={3}
          />
          <FormControlLabel
            sx={{ mt: 1, alignItems: 'flex-start' }}
            control={<Checkbox checked={emailAlerts} onChange={(event) => setEmailAlerts(event.target.checked)} />}
            label="Send me privacy-safe appointment alerts by email. Medical details will stay in my Zentro account."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button 
            onClick={handleSubmit} 
            variant="contained"
            disabled={!newAppointment.doctorName || !newAppointment.date || !newAppointment.time}
          >
            Schedule
          </Button>
        </DialogActions>
      </Dialog>
      </Container>
    </Box>
  );
}
