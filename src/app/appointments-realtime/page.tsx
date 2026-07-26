'use client';

import React, { useCallback, useState, useEffect } from 'react';
import {
  Container,
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  CircularProgress,
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  IconButton,
  Stack,
} from '@mui/material';
import type { ChipProps } from '@mui/material';
import EventIcon from '@mui/icons-material/Event';
import RefreshIcon from '@mui/icons-material/Refresh';
import EditIcon from '@mui/icons-material/Edit';

interface Appointment {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  patientCity: string;
  feverStatus: { hasActiveFever: boolean; feverType?: string };
  date: string;
  time: string;
  type: string;
  status: string;
  clinician: string;
  notes: string;
}

interface AppointmentStats {
  total: number;
  byStatus: Record<string, number>;
  byType: Record<string, number>;
}

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [stats, setStats] = useState<AppointmentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tabValue, setTabValue] = useState(0);
  const [filterType, setFilterType] = useState('upcoming');
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [lastRefresh, setLastRefresh] = useState<string>(new Date().toLocaleTimeString());

  const fetchAppointments = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/clinician/appointments?filter=${filterType}&limit=100`);

      if (!response.ok) throw new Error('Failed to fetch appointments');

      const data = await response.json();
      setAppointments(data.appointments);
      setStats(data.stats);
      setError(null);
      setLastRefresh(new Date().toLocaleTimeString());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [filterType]);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchAppointments();
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchAppointments]);

  const getStatusColor = (status: string): ChipProps['color'] => {
    switch (status) {
      case 'Scheduled':
        return 'info';
      case 'Completed':
        return 'success';
      case 'Cancelled':
        return 'error';
      case 'No-show':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      'General Checkup': '#5aa9a7',
      'Fever Follow-up': '#ff6b6b',
      'Lab Test': '#4facfe',
      Vaccination: '#51cf66',
      Consultation: '#ffd43b',
      Emergency: '#ff6b6b',
    };
    return colors[type] || '#999';
  };

  if (loading && !appointments.length) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          bgcolor: '#f5f8f8',
        }}
      >
        <CircularProgress sx={{ color: '#0b6f73' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f8f8', py: 6 }}>
      <Container maxWidth="xl">
        {/* Header */}
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={2} sx={{ mb: 5 }}>
          <Stack direction="row" spacing={2} alignItems="center">
            <Box sx={{ p: 1.5, borderRadius: '12px', bgcolor: '#e1f2f1', display: 'flex', alignItems: 'center' }}>
              <EventIcon sx={{ fontSize: 32, color: '#0b6f73' }} />
            </Box>
            <Box>
              <Typography variant="h3" sx={{ color: '#102f35', fontWeight: 750, letterSpacing: '-0.025em' }}>
                Appointments & Scheduling
              </Typography>
              <Typography variant="body2" sx={{ color: '#60767a' }}>
                Last updated: {lastRefresh}
              </Typography>
            </Box>
          </Stack>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={() => fetchAppointments()}
            sx={{
              borderColor: '#0b6f73',
              color: '#0b6f73',
              '&:hover': { bgcolor: '#f7fbfb', borderColor: '#07575b' },
            }}
          >
            Refresh
          </Button>
        </Stack>

        {error && <Alert severity="error" sx={{ mb: 4 }}>{error}</Alert>}

        {/* Stats Cards */}
        {stats && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)' }, gap: 3, mb: 4 }}>
            <Card sx={{ bgcolor: '#ffffff', border: '1px solid #dfe8e9', borderRadius: '12px', boxShadow: '0 8px 24px rgba(24, 61, 67, 0.04)' }}>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="body2" sx={{ color: '#60767a', mb: 1, fontWeight: 600 }}>
                  Total Appointments
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 750, color: '#102f35' }}>
                  {stats.total}
                </Typography>
              </CardContent>
            </Card>

            <Card sx={{ bgcolor: '#ffffff', border: '1px solid #dfe8e9', borderRadius: '12px', boxShadow: '0 8px 24px rgba(24, 61, 67, 0.04)' }}>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="body2" sx={{ color: '#60767a', mb: 1, fontWeight: 600 }}>
                  Scheduled
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 750, color: '#0b6f73' }}>
                  {stats.byStatus.Scheduled || 0}
                </Typography>
              </CardContent>
            </Card>

            <Card sx={{ bgcolor: '#ffffff', border: '1px solid #dfe8e9', borderRadius: '12px', boxShadow: '0 8px 24px rgba(24, 61, 67, 0.04)' }}>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="body2" sx={{ color: '#60767a', mb: 1, fontWeight: 600 }}>
                  Completed
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 750, color: '#2a9d8f' }}>
                  {stats.byStatus.Completed || 0}
                </Typography>
              </CardContent>
            </Card>

            <Card sx={{ bgcolor: '#ffffff', border: '1px solid #dfe8e9', borderRadius: '12px', boxShadow: '0 8px 24px rgba(24, 61, 67, 0.04)' }}>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="body2" sx={{ color: '#60767a', mb: 1, fontWeight: 600 }}>
                  Cancelled
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 750, color: '#e76f51' }}>
                  {stats.byStatus.Cancelled || 0}
                </Typography>
              </CardContent>
            </Card>
          </Box>
        )}

        {/* Tabs */}
        <Paper sx={{ background: '#ffffff', border: '1px solid #dfe8e9', borderRadius: '12px', overflow: 'hidden', mb: 3, boxShadow: '0 8px 24px rgba(24, 61, 67, 0.04)' }}>
          <Tabs
            value={tabValue}
            onChange={(e, v) => {
              setTabValue(v);
              setFilterType(v === 0 ? 'upcoming' : 'past');
            }}
            TabIndicatorProps={{ sx: { bgcolor: '#0b6f73' } }}
            sx={{
              '& .MuiTab-root.Mui-selected': {
                color: '#0b6f73',
                fontWeight: 700
              }
            }}
          >
            <Tab label={`📅 Upcoming Appointments (${stats?.byStatus.Scheduled || 0})`} />
            <Tab label={`✅ Past Appointments (${(stats?.total || 0) - (stats?.byStatus.Scheduled || 0) || 0})`} />
          </Tabs>
        </Paper>

        {/* Appointments Table */}
        <TableContainer 
          component={Paper} 
          sx={{ 
            bgcolor: '#ffffff', 
            border: '1px solid #dfe8e9', 
            borderRadius: '12px',
            boxShadow: '0 12px 32px rgba(24, 61, 67, 0.06)',
            overflow: 'hidden'
          }}
        >
          <Table>
            <TableHead sx={{ bgcolor: '#f8f9fa' }}>
              <TableRow>
                <TableCell><Typography fontWeight="bold" sx={{ color: '#17383e' }}>Appointment ID</Typography></TableCell>
                <TableCell><Typography fontWeight="bold" sx={{ color: '#17383e' }}>Patient</Typography></TableCell>
                <TableCell><Typography fontWeight="bold" sx={{ color: '#17383e' }}>Date & Time</Typography></TableCell>
                <TableCell><Typography fontWeight="bold" sx={{ color: '#17383e' }}>Type</Typography></TableCell>
                <TableCell><Typography fontWeight="bold" sx={{ color: '#17383e' }}>Clinician</Typography></TableCell>
                <TableCell><Typography fontWeight="bold" sx={{ color: '#17383e' }}>Status</Typography></TableCell>
                <TableCell><Typography fontWeight="bold" sx={{ color: '#17383e' }}>City</Typography></TableCell>
                <TableCell><Typography fontWeight="bold" sx={{ color: '#17383e' }}>Actions</Typography></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {appointments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} sx={{ textAlign: 'center', py: 4 }}>
                    <Typography color="textSecondary">No appointments found</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                appointments.map((apt) => (
                  <TableRow key={apt.appointmentId} hover sx={{ '&:hover': { bgcolor: '#f7fbfb !important' } }}>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', color: '#17383e' }}>
                        {apt.appointmentId}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Box>
                        <Typography variant="body2" fontWeight="bold" sx={{ color: '#17383e' }}>
                          {apt.patientName}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#60767a' }}>
                          {apt.patientAge}y, {apt.patientGender}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box>
                        <Typography variant="body2" fontWeight="bold" sx={{ color: '#17383e' }}>
                          {apt.date}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#60767a' }}>
                          {apt.time}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={apt.type}
                        size="small"
                        sx={{
                          background: getTypeColor(apt.type),
                          color: '#fff',
                          fontWeight: 650
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: '#17383e' }}>{apt.clinician}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={apt.status}
                        size="small"
                        color={getStatusColor(apt.status)}
                        sx={{ fontWeight: 650 }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ color: '#17383e' }}>{apt.patientCity}</Typography>
                    </TableCell>
                    <TableCell>
                      <IconButton
                        size="small"
                        onClick={() => {
                          setSelectedAppointment(apt);
                          setOpenDialog(true);
                        }}
                        sx={{ color: '#0b6f73', '&:hover': { bgcolor: '#e1f2f1' } }}
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {/* Details Dialog */}
        <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ color: '#102f35', fontWeight: 750 }}>Appointment Details</DialogTitle>
          <DialogContent sx={{ py: 2 }}>
            {selectedAppointment && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box>
                  <Typography variant="body2" sx={{ mb: 1, color: '#17383e' }}>
                    <strong>Appointment ID:</strong> {selectedAppointment.appointmentId}
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 1, color: '#17383e' }}>
                    <strong>Patient:</strong> {selectedAppointment.patientName} ({selectedAppointment.patientAge}y)
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 1, color: '#17383e' }}>
                    <strong>Date:</strong> {selectedAppointment.date}
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 1, color: '#17383e' }}>
                    <strong>Time:</strong> {selectedAppointment.time}
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 1, color: '#17383e' }}>
                    <strong>Type:</strong> {selectedAppointment.type}
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 1, color: '#17383e' }}>
                    <strong>Clinician:</strong> {selectedAppointment.clinician}
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 1, color: '#17383e' }}>
                    <strong>Status:</strong> {selectedAppointment.status}
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 1, color: '#17383e' }}>
                    <strong>Location:</strong> {selectedAppointment.patientCity}
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 1, color: '#17383e' }}>
                    <strong>Notes:</strong> {selectedAppointment.notes}
                  </Typography>
                  {selectedAppointment.feverStatus.hasActiveFever && (
                    <Alert severity="warning" sx={{ mt: 2 }}>
                      Patient has active fever ({selectedAppointment.feverStatus.feverType})
                    </Alert>
                  )}
                </Box>
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenDialog(false)} sx={{ color: '#60767a' }}>Close</Button>
            <Button variant="contained" sx={{ bgcolor: '#0b6f73', '&:hover': { bgcolor: '#07575b' } }}>Reschedule</Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Box>
  );
}
