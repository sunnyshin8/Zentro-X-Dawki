'use client';

import { useEffect, useState } from 'react';
import {
  Container,
  Box,
  Typography,
  TextField,
  Button,
  List,
  ListItem,
  ListItemText,
  Tabs,
  Tab,
  Autocomplete,
  Divider,
  Chip,
  Paper,
  Alert,
  CircularProgress,
  Stack,
} from '@mui/material';
import type { ChipProps } from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import ScheduleIcon from '@mui/icons-material/Schedule';
import GroupIcon from '@mui/icons-material/Group';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import PersonIcon from '@mui/icons-material/Person';
import HistoryIcon from '@mui/icons-material/History';
import type {
  JavaTelehealthVerification,
  TelehealthVerificationStatus,
} from '@/services/javaMicroservice';

interface PatientConsultationHistoryItem {
  consultationId: string;
  occurredAt: string;
  status: TelehealthVerificationStatus;
  clinicianReviewed: boolean;
  summary: string | null;
  followUpRequired: boolean;
}

interface PatientDirectoryEntry {
  patientId: string;
  personalInfo: {
    firstName: string;
    lastName: string;
    age: number;
    gender: string;
    bloodType: string;
    phone: string;
  };
  address: { city: string; state: string };
  medicalHistory: {
    riskLevel: string;
    majorConditions: Array<{
      condition: string;
      severity: string;
      diagnosedDate: string;
      status: string;
      notes: string;
    }>;
    currentMedications: Array<{
      name: string;
      dosage: string;
      frequency: string;
      startDate: string;
    }>;
    allergies: string[];
    lastVisit: string;
  };
  insurance: {
    provider: string;
    policyNumber: string;
    validUntil: string;
  };
}

// Enhanced Telehealth MVP with vibrant gradients and modern UI

export default function TelehealthPage() {
  const [room, setRoom] = useState('');
  const [scheduled, setScheduled] = useState<Array<{ id: string; room: string; datetime: string }>>([]);
  const [datetime, setDatetime] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const [selectedPatient, setSelectedPatient] = useState<PatientDirectoryEntry | null>(null);
  const [patientSearchTerm, setPatientSearchTerm] = useState('');
  const [meetingPopup, setMeetingPopup] = useState<Window | null>(null);
  const [verification, setVerification] = useState<JavaTelehealthVerification | null>(null);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [clinicianId, setClinicianId] = useState('');
  const [verificationNotes, setVerificationNotes] = useState('');
  const [sessionRole, setSessionRole] = useState<string | null>(null);
  const [patients, setPatients] = useState<PatientDirectoryEntry[]>([]);
  const [patientDirectoryError, setPatientDirectoryError] = useState<string | null>(null);
  const [patientDirectoryAccess, setPatientDirectoryAccess] = useState(false);
  const [consultationHistory, setConsultationHistory] = useState<PatientConsultationHistoryItem[]>([]);
  const [consultationHistoryLoading, setConsultationHistoryLoading] = useState(true);
  const [consultationHistoryError, setConsultationHistoryError] = useState<string | null>(null);
  const hasClinicalRole = sessionRole === 'clinician' || sessionRole === 'admin';
  const canAccessPatientHistory = hasClinicalRole && patientDirectoryAccess;

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/session', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json() as Promise<{ user?: { role?: string } }>;
      })
      .then((data) => setSessionRole(data?.user?.role || null))
      .catch((error) => {
        if (error instanceof Error && error.name !== 'AbortError') setSessionRole(null);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setConsultationHistoryLoading(true);
    fetch('/api/telehealth/history', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load consultation history.');
        setConsultationHistory(Array.isArray(data.consultations) ? data.consultations : []);
        setConsultationHistoryError(null);
      })
      .catch((error) => {
        if (error instanceof Error && error.name !== 'AbortError') {
          setConsultationHistory([]);
          setConsultationHistoryError(error.message);
        }
      })
      .finally(() => setConsultationHistoryLoading(false));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!hasClinicalRole) {
      setTabValue(0);
      setPatients([]);
      setSelectedPatient(null);
      setPatientDirectoryAccess(false);
      return;
    }
    const controller = new AbortController();
    fetch('/api/clinician/patients', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load the patient directory.');
        setPatients(Array.isArray(data.patients) ? data.patients : []);
        setPatientDirectoryAccess(true);
      })
      .catch((error) => {
        if (error instanceof Error && error.name !== 'AbortError') {
          setPatientDirectoryError(null);
          setPatients([]);
          setPatientDirectoryAccess(false);
          setTabValue(0);
        }
      });
    return () => controller.abort();
  }, [hasClinicalRole]);

  useEffect(() => {
    const verificationId = new URLSearchParams(window.location.search).get('verificationId');
    if (!verificationId) return;

    const controller = new AbortController();
    setVerificationLoading(true);
    fetch(`/api/dawki/telehealth-verifications?verificationId=${encodeURIComponent(verificationId)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load Dawki verification.');
        const loaded = data.verification as JavaTelehealthVerification;
        setVerification(loaded);
        setRoom(loaded.roomName);
        setVerificationNotes(loaded.verificationNotes || '');
      })
      .catch((error) => {
        if (error instanceof Error && error.name !== 'AbortError') setVerificationError(error.message);
      })
      .finally(() => setVerificationLoading(false));

    return () => controller.abort();
  }, []);

  const updateVerification = async (status: Exclude<TelehealthVerificationStatus, 'REQUESTED'>) => {
    if (!verification || !clinicianId.trim()) return;
    setVerificationLoading(true);
    setVerificationError(null);
    try {
      const response = await fetch('/api/dawki/telehealth-verifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verificationId: verification.verificationId,
          status,
          clinicianId: clinicianId.trim(),
          verificationNotes: verificationNotes.trim() || undefined,
          actorId: clinicianId.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to update verification.');
      setVerification(data.verification as JavaTelehealthVerification);
    } catch (error) {
      setVerificationError(error instanceof Error ? error.message : 'Unable to update verification.');
    } finally {
      setVerificationLoading(false);
    }
  };

  // Function to open meeting in popup window
  const openMeetingPopup = (roomName: string) => {
    const meetingUrl = `https://meet.jit.si/${encodeURIComponent(roomName)}#userInfo.displayName="Patient%20User"`;

    // Calculate optimal dimensions for landscape video meeting
    const screenWidth = window.screen.width;
    const screenHeight = window.screen.height;
    const popupWidth = Math.min(1280, screenWidth * 0.9); // 90% of screen width, max 1280px
    const popupHeight = Math.min(720, screenHeight * 0.8); // 80% of screen height, max 720px

    const left = (screenWidth - popupWidth) / 2;
    const top = (screenHeight - popupHeight) / 2;

    const popup = window.open(
      meetingUrl,
      'telehealth_meeting',
      `width=${popupWidth},height=${popupHeight},left=${left},top=${top},resizable=yes,scrollbars=no,toolbar=no,menubar=no,location=no,status=no`
    );

    if (popup) {
      setMeetingPopup(popup);
      popup.focus();

      // Monitor popup close
      const checkClosed = setInterval(() => {
        if (popup.closed) {
          setMeetingPopup(null);
          clearInterval(checkClosed);
        }
      }, 1000);
    } else {
      alert('Please allow popups for this site to open the video meeting window.');
    }
  };

  const createRandomRoom = () => {
    const r = `Zentro-${Math.random().toString(36).slice(2, 9)}`;
    setRoom(r);
  };

  const scheduleMeeting = () => {
    if (!room || !datetime) return;
    setScheduled((s) => [...s, { id: String(s.length + 1), room, datetime }]);
    setRoom('');
    setDatetime('');
  };

  // Filter patients based on search term
  const filteredPatients = patients.filter((patient) =>
    `${patient.personalInfo.firstName} ${patient.personalInfo.lastName}`.toLowerCase().includes(patientSearchTerm.toLowerCase()) ||
    patient.patientId.toLowerCase().includes(patientSearchTerm.toLowerCase())
  );

  const handlePatientSelect = (patient: PatientDirectoryEntry) => {
    setSelectedPatient(patient);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getRiskLevelColor = (riskLevel: string): ChipProps['color'] => {
    switch (riskLevel.toLowerCase()) {
      case 'critical': return 'error';
      case 'high': return 'warning';
      case 'moderate': return 'info';
      case 'low': return 'success';
      default: return 'default';
    }
  };

  return (
    <>
      <style>
        {`
          @keyframes pulse {
            0% {
              transform: scale(1);
              opacity: 1;
            }
            50% {
              transform: scale(1.1);
              opacity: 0.8;
            }
            100% {
              transform: scale(1);
              opacity: 1;
            }
          }
        `}
      </style>
      <Box sx={{
        minHeight: '100vh',
        // background: 'linear-gradient(135deg, #134e5e 0%, #71b280 25%, #4facfe 50%, #00f2fe 75%, #43e97b 100%)', // Removed for global theme
        pt: { xs: 12, md: 16 },
        pb: 4
      }}>
        <Container maxWidth="lg">
          <Typography variant="h3" component="h1" sx={{
            mb: 3,
            fontWeight: 'bold',
            background: 'linear-gradient(45deg, #0288d1 30%, #26c6da 90%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            textAlign: 'center',
            textShadow: '0 2px 4px rgba(0,0,0,0.1)'
          }}>
            🎥 Telehealth Platform
          </Typography>

          {/* Navigation Tabs */}
          <Box sx={{
            background: 'rgba(255, 255, 255, 0.7)',
            backdropFilter: 'blur(10px)',
            borderRadius: '20px',
            border: '1px solid rgba(255, 255, 255, 0.8)',
            mb: 3,
            boxShadow: '0 8px 32px rgba(31, 38, 135, 0.1)'
          }}>
            <Tabs
              value={tabValue}
              onChange={(e, newValue) => setTabValue(newValue)}
              variant="fullWidth"
              sx={{
                '& .MuiTab-root': {
                  color: 'text.secondary',
                  fontWeight: 'bold',
                  py: 2,
                  '&.Mui-selected': {
                    color: 'primary.main',
                    background: 'rgba(0, 119, 182, 0.1)',
                  }
                },
                '& .MuiTabs-indicator': {
                  backgroundColor: 'primary.main',
                  height: 3
                }
              }}
            >
              <Tab label="Video Consultation" icon={<VideocamIcon />} />
              <Tab label="My Consultations" icon={<HistoryIcon />} />
              {canAccessPatientHistory && <Tab label="Patient Directory" icon={<PersonIcon />} />}
            </Tabs>
          </Box>

          {verificationLoading && !verification && (
            <Paper sx={{ p: 3, mb: 3, textAlign: 'center' }}>
              <CircularProgress size={26} />
              <Typography sx={{ mt: 1 }}>Loading Dawki verification handoff…</Typography>
            </Paper>
          )}

          {verificationError && <Alert severity="error" sx={{ mb: 3 }}>{verificationError}</Alert>}

          {verification && (
            <Paper sx={{ p: { xs: 2, md: 3 }, mb: 3, borderRadius: 3, border: '1px solid', borderColor: 'primary.light' }}>
              <Stack spacing={2}>
                <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
                  <Box>
                    <Typography variant="h5" fontWeight={800}>Dawki doctor verification</Typography>
                    <Typography variant="body2" color="text.secondary">
                      This automated result is not clinically confirmed until a clinician completes this record.
                    </Typography>
                  </Box>
                  <Chip
                    label={verification.status.replaceAll('_', ' ')}
                    color={verification.status === 'VERIFIED' ? 'success' : verification.status === 'NEEDS_FOLLOW_UP' ? 'warning' : 'info'}
                  />
                </Stack>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} flexWrap="wrap">
                  <Chip label={`Risk: ${verification.risk}`} variant="outlined" />
                  <Chip label={`Journey: ${verification.journeyId.slice(0, 8)}…`} variant="outlined" />
                  <Chip label={`Rules: ${verification.rulesetVersion}`} variant="outlined" />
                  {verification.clinicalReviewId && (
                    <Chip label={`Review: ${verification.clinicalReviewId}`} variant="outlined" />
                  )}
                </Stack>

                {verification.status !== 'VERIFIED' && verification.status !== 'NEEDS_FOLLOW_UP' && (
                  <Button
                    variant="contained"
                    startIcon={<VideocamIcon />}
                    onClick={() => openMeetingPopup(verification.roomName)}
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    Join verification video room
                  </Button>
                )}

                {hasClinicalRole && (
                  <>
                    <Divider />
                    <Typography variant="subtitle2" fontWeight={800}>Clinician controls</Typography>
                    <TextField
                      label="Clinician ID"
                      value={clinicianId}
                      onChange={(event) => setClinicianId(event.target.value)}
                      disabled={verification.status === 'VERIFIED' || verification.status === 'NEEDS_FOLLOW_UP'}
                      size="small"
                    />
                    {verification.status === 'REQUESTED' && (
                      <Button
                        variant="outlined"
                        disabled={verificationLoading || !clinicianId.trim()}
                        onClick={() => updateVerification('IN_CONSULTATION')}
                        sx={{ alignSelf: 'flex-start' }}
                      >
                        Start clinician verification
                      </Button>
                    )}
                    {verification.status === 'IN_CONSULTATION' && (
                      <>
                        <TextField
                          required
                          multiline
                          minRows={3}
                          label="Patient-visible consultation summary"
                          value={verificationNotes}
                          onChange={(event) => setVerificationNotes(event.target.value)}
                          helperText="The patient will see this in consultation history. Summarize what was reviewed and the agreed next step without unnecessary PHI."
                        />
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                          <Button
                            variant="contained"
                            color="success"
                            disabled={verificationLoading || !clinicianId.trim() || !verificationNotes.trim()}
                            onClick={() => updateVerification('VERIFIED')}
                          >
                            Confirm reviewed
                          </Button>
                          <Button
                            variant="contained"
                            color="warning"
                            disabled={verificationLoading || !clinicianId.trim() || !verificationNotes.trim()}
                            onClick={() => updateVerification('NEEDS_FOLLOW_UP')}
                          >
                            Needs follow-up
                          </Button>
                        </Stack>
                      </>
                    )}
                    {(verification.status === 'VERIFIED' || verification.status === 'NEEDS_FOLLOW_UP') && (
                      <Alert severity={verification.status === 'VERIFIED' ? 'success' : 'warning'}>
                        Outcome recorded by <strong>{verification.clinicianId}</strong>: {verification.verificationNotes}
                      </Alert>
                    )}
                  </>
                )}
              </Stack>
            </Paper>
          )}

          {/* Tab Content */}
          {tabValue === 0 && (
            <Box sx={{ display: 'flex', gap: 3, flexDirection: { xs: 'column', md: 'row' }, mb: 4 }}>
              <Box sx={{
                background: 'rgba(255, 255, 255, 0.8)',
                backdropFilter: 'blur(10px)',
                borderRadius: '20px',
                border: '1px solid rgba(255, 255, 255, 0.9)',
                p: 3,
                flex: 1,
                boxShadow: '0 8px 32px rgba(31, 38, 135, 0.1)'
              }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                  <VideocamIcon sx={{
                    fontSize: 28,
                    color: '#fff',
                    background: 'linear-gradient(45deg, #0077b6, #00b4d8)',
                    borderRadius: '8px',
                    p: 0.5,
                    mr: 2
                  }} />
                  <Typography variant="h6" sx={{ color: 'text.primary', fontWeight: 'bold' }}>
                    Quick Meeting
                  </Typography>
                </Box>

                <Box sx={{ display: 'flex', gap: 1, mb: 3, flexDirection: { xs: 'column', sm: 'row' } }}>
                  <TextField
                    label="Room Name"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    size="small"
                    fullWidth
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        color: 'text.primary',
                        borderRadius: '12px',
                        background: 'rgba(255,255,255,0.5)',
                        '& fieldset': {
                          borderColor: 'rgba(0,0,0,0.2)'
                        },
                        '&:hover fieldset': {
                          borderColor: 'primary.main'
                        }
                      },
                      '& .MuiInputLabel-root': {
                        color: 'text.secondary'
                      }
                    }}
                  />
                  <Button
                    variant="outlined"
                    onClick={createRandomRoom}
                    sx={{
                      borderColor: 'primary.main',
                      color: 'primary.main',
                      borderRadius: '12px',
                      '&:hover': {
                        borderColor: 'primary.dark',
                        background: 'rgba(0,119,182,0.1)'
                      }
                    }}
                  >
                    Generate
                  </Button>
                  <Button
                    variant="contained"
                    onClick={() => openMeetingPopup(room)}
                    disabled={!room}
                    startIcon={<PlayArrowIcon />}
                    sx={{
                      background: 'linear-gradient(45deg, #0077b6, #00b4d8)',
                      borderRadius: '12px',
                      boxShadow: '0 4px 15px rgba(0, 119, 182, 0.3)',
                      '&:hover': {
                        background: 'linear-gradient(45deg, #0096c7, #48cae4)',
                      }
                    }}
                  >
                    Join
                  </Button>
                </Box>

                <Box sx={{
                  background: 'rgba(0,119,182,0.05)',
                  borderRadius: '15px',
                  p: 2,
                  border: '1px solid rgba(0,119,182,0.1)'
                }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    <ScheduleIcon sx={{ color: 'primary.main', mr: 1 }} />
                    <Typography variant="subtitle1" sx={{ color: 'text.primary' }}>Schedule a meeting</Typography>
                  </Box>
                  <TextField
                    label="Date & Time"
                    type="datetime-local"
                    value={datetime}
                    onChange={(e) => setDatetime(e.target.value)}
                    fullWidth
                    sx={{
                      mb: 2,
                      '& .MuiOutlinedInput-root': {
                        color: 'text.primary',
                        borderRadius: '12px',
                        background: 'rgba(255,255,255,0.5)',
                        '& fieldset': {
                          borderColor: 'rgba(0,0,0,0.2)'
                        }
                      },
                      '& .MuiInputLabel-root': {
                        color: 'text.secondary'
                      }
                    }}
                    InputLabelProps={{
                      shrink: true,
                    }}
                  />
                  <Button
                    variant="contained"
                    onClick={scheduleMeeting}
                    disabled={!datetime || !room}
                    startIcon={<ScheduleIcon />}
                    sx={{
                      background: 'linear-gradient(45deg, #2c5364, #4facfe)',
                      borderRadius: '12px',
                      boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)',
                    }}
                  >
                    Schedule
                  </Button>
                </Box>
              </Box>

              <Box sx={{
                background: '#ffffff',
                backdropFilter: 'blur(10px)',
                borderRadius: '20px',
                border: '1px solid #d9e7eb',
                p: 3,
                width: { md: 320 },
                boxShadow: '0 14px 36px rgba(28, 67, 78, 0.10)'
              }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <GroupIcon sx={{ color: '#087f82', mr: 1 }} />
                  <Typography variant="h6" sx={{ color: '#17343a', fontWeight: 'bold' }}>
                    Upcoming Meetings
                  </Typography>
                </Box>
                {scheduled.length === 0 ? (
                  <Box sx={{
                    textAlign: 'center',
                    py: 3,
                    background: '#f5f9fa',
                    borderRadius: '12px',
                    border: '1px solid #dfeaec'
                  }}>
                    <Typography variant="body2" sx={{ color: '#60787d' }}>
                      No scheduled meetings yet.
                    </Typography>
                  </Box>
                ) : (
                  <List>
                    {scheduled.map((m) => (
                      <ListItem key={m.id} sx={{
                        background: '#f7fafb',
                        borderRadius: '12px',
                        mb: 1,
                        border: '1px solid #dfeaec'
                      }}>
                        <ListItemText
                          primary={m.room}
                          secondary={new Date(m.datetime).toLocaleString()}
                          primaryTypographyProps={{ sx: { color: '#17343a', fontWeight: 700 } }}
                          secondaryTypographyProps={{ sx: { color: '#60787d' } }}
                        />
                        <Button
                          onClick={() => openMeetingPopup(m.room)}
                          size="small"
                          sx={{
                            background: 'linear-gradient(45deg, #00f2fe, #43e97b)',
                            color: '#fff',
                            borderRadius: '8px',
                            minWidth: '60px'
                          }}
                        >
                          Join
                        </Button>
                      </ListItem>
                    ))}
                  </List>
                )}
              </Box>

              <Box sx={{
                background: '#eef7f7',
                backdropFilter: 'blur(15px)',
                borderRadius: '25px',
                border: '1px solid #d3e6e5',
                boxShadow: '0 15px 35px rgba(28, 67, 78, 0.10)',
                overflow: 'hidden',
                height: '70vh',
                flex: 1.35,
                minWidth: 0,
              }}>
                {meetingPopup && !meetingPopup.closed ? (
                  <Box sx={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'linear-gradient(45deg, rgba(67, 233, 123, 0.2), rgba(76, 172, 254, 0.2))',
                    border: '2px solid rgba(67, 233, 123, 0.5)',
                    borderRadius: '15px'
                  }}>
                    <VideocamIcon sx={{
                      fontSize: 80,
                      color: '#43e97b',
                      mb: 2,
                      animation: 'pulse 2s infinite'
                    }} />
                    <Typography variant="h5" sx={{
                      color: '#43e97b',
                      textAlign: 'center',
                      fontWeight: 'bold',
                      mb: 1
                    }}>
                      Meeting in Progress
                    </Typography>
                    <Typography variant="body1" sx={{
                      color: '#35565c',
                      textAlign: 'center',
                      mb: 2
                    }}>
                      Your video meeting is now open in a separate window
                    </Typography>
                    <Button
                      variant="outlined"
                      onClick={() => meetingPopup.focus()}
                      sx={{
                        color: '#43e97b',
                        borderColor: '#43e97b',
                        '&:hover': {
                          backgroundColor: 'rgba(67, 233, 123, 0.1)',
                          borderColor: '#43e97b'
                        }
                      }}
                    >
                      Focus Meeting Window
                    </Button>
                  </Box>
                ) : (
                  <Box sx={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'linear-gradient(45deg, rgba(76, 172, 254, 0.1), rgba(67, 233, 123, 0.1))'
                  }}>
                    <VideocamIcon sx={{
                      fontSize: 80,
                      color: '#77aeb3',
                      mb: 2
                    }} />
                    <Typography variant="h6" sx={{
                      color: '#24474d',
                      textAlign: 'center',
                      maxWidth: '400px'
                    }}>
                      Join or schedule a meeting to start your video consultation
                    </Typography>
                    <Typography variant="body2" sx={{
                      color: '#60787d',
                      mt: 1,
                      textAlign: 'center',
                      maxWidth: '450px'
                    }}>
                      Secure, encrypted video calls for healthcare. Meetings open in optimized popup windows for the best experience.
                    </Typography>
                  </Box>
                )}
              </Box>
            </Box>
          )}

          {/* Patient-owned consultation history */}
          {tabValue === 1 && (
            <Box sx={{ mb: 4 }}>
              <Paper sx={{ p: { xs: 2.5, md: 3.5 }, borderRadius: 4, border: '1px solid #d9e7eb', boxShadow: '0 14px 36px rgba(28, 67, 78, 0.10)' }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1} sx={{ mb: 3 }}>
                  <Box>
                    <Typography variant="h5" sx={{ color: '#17343a', fontWeight: 800 }}>My consultation history</Typography>
                    <Typography variant="body2" sx={{ color: '#60787d', mt: 0.5 }}>
                      Only consultations connected to your signed-in account are shown here.
                    </Typography>
                  </Box>
                  <Chip label="Private to your account" color="success" variant="outlined" />
                </Stack>

                {consultationHistoryLoading && (
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 4, justifyContent: 'center' }}>
                    <CircularProgress size={24} />
                    <Typography color="text.secondary">Loading your consultations…</Typography>
                  </Stack>
                )}
                {!consultationHistoryLoading && consultationHistoryError && (
                  <Alert severity="warning">{consultationHistoryError}</Alert>
                )}
                {!consultationHistoryLoading && !consultationHistoryError && consultationHistory.length === 0 && (
                  <Box sx={{ py: 5, textAlign: 'center', bgcolor: '#f6fafb', borderRadius: 3, border: '1px solid #dfeaec' }}>
                    <HistoryIcon sx={{ fontSize: 42, color: '#789096', mb: 1 }} />
                    <Typography sx={{ color: '#24474d', fontWeight: 750 }}>No past consultations yet</Typography>
                    <Typography variant="body2" sx={{ color: '#60787d', mt: 0.5 }}>
                      Completed telehealth consultations and clinician summaries will appear here.
                    </Typography>
                  </Box>
                )}
                {!consultationHistoryLoading && consultationHistory.length > 0 && (
                  <Stack spacing={2}>
                    {consultationHistory.map((consultation) => (
                      <Paper key={consultation.consultationId} variant="outlined" sx={{ p: 2.5, borderRadius: 3, bgcolor: '#f9fcfc', borderColor: '#d9e7eb' }}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1.5}>
                          <Box>
                            <Typography sx={{ color: '#17343a', fontWeight: 800 }}>
                              Telehealth consultation
                            </Typography>
                            <Typography variant="body2" sx={{ color: '#60787d', mt: 0.4 }}>
                              {new Date(consultation.occurredAt).toLocaleString('en-IN', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                            </Typography>
                          </Box>
                          <Chip
                            size="small"
                            label={consultation.followUpRequired ? 'Follow-up required' : consultation.clinicianReviewed ? 'Clinician reviewed' : consultation.status.replaceAll('_', ' ')}
                            color={consultation.followUpRequired ? 'warning' : consultation.clinicianReviewed ? 'success' : 'info'}
                          />
                        </Stack>
                        <Divider sx={{ my: 2 }} />
                        <Typography variant="overline" sx={{ color: '#147b70', fontWeight: 800 }}>Consultation summary</Typography>
                        <Typography sx={{ color: '#35565c', mt: 0.5, whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                          {consultation.summary || 'A clinician summary has not been published for this consultation yet.'}
                        </Typography>
                        <Typography variant="caption" sx={{ display: 'block', color: '#789096', mt: 2 }}>
                          Reference: {consultation.consultationId}
                        </Typography>
                      </Paper>
                    ))}
                  </Stack>
                )}
              </Paper>
            </Box>
          )}

          {/* Restricted clinician patient directory */}
          {canAccessPatientHistory && tabValue === 2 && (
            <Box sx={{ mb: 4 }}>
              <Box sx={{
                background: '#ffffff',
                backdropFilter: 'blur(10px)',
                borderRadius: '20px',
                border: '1px solid #d9e7eb',
                p: 3,
                boxShadow: '0 14px 36px rgba(28, 67, 78, 0.10)'
              }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                  <HistoryIcon sx={{
                    fontSize: 28,
                    color: '#fff',
                    background: 'linear-gradient(45deg, #4facfe, #00f2fe)',
                    borderRadius: '8px',
                    p: 0.5,
                    mr: 2
                  }} />
                  <Typography variant="h6" sx={{ color: '#17343a', fontWeight: 'bold' }}>
                    Patient Medical History
                  </Typography>
                </Box>

                {/* Patient Search */}
                <Box sx={{ mb: 3 }}>
                  {patientDirectoryError && <Alert severity="error" sx={{ mb: 2 }}>{patientDirectoryError}</Alert>}
                  <Autocomplete
                    options={filteredPatients}
                    getOptionLabel={(option) =>
                      `${option.personalInfo.firstName} ${option.personalInfo.lastName} (${option.patientId})`
                    }
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Search Patient by Name or ID"
                        variant="outlined"
                        placeholder="Type patient name or ID..."
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            color: '#17343a',
                            borderRadius: '12px',
                            background: '#f8fbfc',
                            '& fieldset': {
                              borderColor: '#b7ccd1'
                            },
                            '&:hover fieldset': {
                              borderColor: '#338e99'
                            }
                          },
                          '& .MuiInputLabel-root': {
                            color: '#526e73'
                          },
                          '& .MuiInputBase-input::placeholder': {
                            color: '#789096',
                            opacity: 1
                          }
                        }}
                      />
                    )}
                    onChange={(event, value) => {
                      if (value) {
                        handlePatientSelect(value);
                      }
                    }}
                    onInputChange={(_event, value) => setPatientSearchTerm(value)}
                    renderOption={(props, option) => {
                      const { key, ...otherProps } = props;
                      return (
                        <li key={key} {...otherProps}>
                          <Box>
                            <Typography variant="body1">
                              {option.personalInfo.firstName} {option.personalInfo.lastName}
                            </Typography>
                            <Typography variant="body2" color="textSecondary">
                              ID: {option.patientId} • Age: {option.personalInfo.age} • Risk: {option.medicalHistory.riskLevel}
                            </Typography>
                          </Box>
                        </li>
                      );
                    }}
                  />
                </Box>

                {/* Patient Details */}
                {selectedPatient && (
                  <Box sx={{
                    background: '#f8fbfc',
                    borderRadius: '15px',
                    p: 3,
                    border: '1px solid #dfeaec'
                  }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                      <Typography variant="h6" sx={{ color: '#17343a', fontWeight: 'bold' }}>
                        {selectedPatient.personalInfo.firstName} {selectedPatient.personalInfo.lastName}
                      </Typography>
                      <Chip
                        label={`Risk: ${selectedPatient.medicalHistory.riskLevel}`}
                        color={getRiskLevelColor(selectedPatient.medicalHistory.riskLevel)}
                        sx={{ fontWeight: 'bold' }}
                      />
                    </Box>

                    {/* Personal Information */}
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="subtitle1" sx={{ color: '#24474d', fontWeight: 'bold', mb: 2 }}>
                        📋 Personal Information
                      </Typography>
                      <Box sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                        gap: 2,
                        background: '#ffffff',
                        p: 2,
                        borderRadius: '12px'
                      }}>
                        <Typography variant="body2" sx={{ color: '#35565c' }}>
                          <strong>Patient ID:</strong> {selectedPatient.patientId}
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#35565c' }}>
                          <strong>Age:</strong> {selectedPatient.personalInfo.age} years
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#35565c' }}>
                          <strong>Gender:</strong> {selectedPatient.personalInfo.gender}
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#35565c' }}>
                          <strong>Blood Type:</strong> {selectedPatient.personalInfo.bloodType}
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#35565c' }}>
                          <strong>Phone:</strong> {selectedPatient.personalInfo.phone}
                        </Typography>
                        <Typography variant="body2" sx={{ color: '#35565c' }}>
                          <strong>Location:</strong> {selectedPatient.address.city}, {selectedPatient.address.state}
                        </Typography>
                      </Box>
                    </Box>

                    {/* Medical Conditions */}
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="subtitle1" sx={{ color: '#24474d', fontWeight: 'bold', mb: 2 }}>
                        🏥 Major Medical Conditions
                      </Typography>
                      {selectedPatient.medicalHistory.majorConditions.map((condition, index) => (
                        <Box key={index} sx={{
                          mb: 2,
                          background: '#ffffff',
                          borderRadius: '12px',
                          p: 2,
                          border: '1px solid #dfeaec'
                        }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                            <Typography variant="h6" sx={{ color: '#087f82', fontWeight: 'bold' }}>
                              {condition.condition}
                            </Typography>
                            <Chip
                              label={condition.severity}
                              size="small"
                              color={condition.severity === 'Critical' ? 'error' :
                                condition.severity === 'High' || condition.severity === 'Severe' ? 'warning' : 'info'}
                            />
                          </Box>
                          <Typography variant="body2" sx={{ color: '#526e73', mb: 1 }}>
                            <strong>Diagnosed:</strong> {formatDate(condition.diagnosedDate)}
                          </Typography>
                          <Typography variant="body2" sx={{ color: '#526e73', mb: 1 }}>
                            <strong>Status:</strong> {condition.status}
                          </Typography>
                          <Typography variant="body2" sx={{ color: '#526e73' }}>
                            <strong>Notes:</strong> {condition.notes}
                          </Typography>
                        </Box>
                      ))}
                    </Box>

                    {/* Current Medications */}
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="subtitle1" sx={{ color: '#24474d', fontWeight: 'bold', mb: 2 }}>
                        💊 Current Medications
                      </Typography>
                      <Box sx={{
                        background: '#ffffff',
                        borderRadius: '12px',
                        p: 2,
                        border: '1px solid #dfeaec',
                        maxHeight: '300px',
                        overflowY: 'auto'
                      }}>
                        {selectedPatient.medicalHistory.currentMedications.map((medication, index) => (
                          <Box key={index} sx={{
                            mb: 2,
                            pb: 2,
                            borderBottom: index < selectedPatient.medicalHistory.currentMedications.length - 1 ?
                              '1px solid #dfeaec' : 'none'
                          }}>
                            <Typography variant="body1" sx={{ color: '#17343a', fontWeight: 'bold' }}>
                              {medication.name}
                            </Typography>
                            <Typography variant="body2" sx={{ color: '#526e73' }}>
                              <strong>Dosage:</strong> {medication.dosage} • <strong>Frequency:</strong> {medication.frequency}
                            </Typography>
                            <Typography variant="body2" sx={{ color: '#60787d' }}>
                              <strong>Started:</strong> {formatDate(medication.startDate)}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    </Box>

                    {/* Allergies */}
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="subtitle1" sx={{ color: '#24474d', fontWeight: 'bold', mb: 2 }}>
                        ⚠️ Allergies & Contraindications
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                        {selectedPatient.medicalHistory.allergies.map((allergy: string, index: number) => (
                          <Chip
                            key={index}
                            label={allergy}
                            color="error"
                            variant="outlined"
                            size="small"
                            sx={{
                              fontWeight: 'bold',
                              '& .MuiChip-label': { color: '#a12d24' },
                              borderColor: '#d95b50',
                              backgroundColor: '#fff7f5'
                            }}
                          />
                        ))}
                      </Box>
                    </Box>

                    {/* Insurance & Last Visit */}
                    <Box sx={{
                      background: '#ffffff',
                      borderRadius: '12px',
                      p: 2,
                      border: '1px solid #dfeaec'
                    }}>
                      <Typography variant="subtitle2" sx={{ color: '#17343a', fontWeight: 'bold', mb: 1 }}>
                        📄 Insurance: {selectedPatient.insurance.provider}
                      </Typography>
                      <Typography variant="body2" sx={{ color: '#526e73', mb: 2 }}>
                        Policy: {selectedPatient.insurance.policyNumber} • Valid Until: {formatDate(selectedPatient.insurance.validUntil)}
                      </Typography>
                      <Typography variant="body2" sx={{ color: '#60787d' }}>
                        <strong>Last Visit:</strong> {formatDate(selectedPatient.medicalHistory.lastVisit)}
                      </Typography>
                    </Box>
                  </Box>
                )}

                {!selectedPatient && (
                  <Box sx={{
                    textAlign: 'center',
                    py: 6,
                    background: '#f7fafb',
                    borderRadius: '15px',
                    border: '1px solid #dfeaec'
                  }}>
                    <PersonIcon sx={{ fontSize: 60, color: '#91a9ae', mb: 2 }} />
                    <Typography variant="h6" sx={{ color: '#24474d', mb: 1, fontWeight: 700 }}>
                      No Patient Selected
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#60787d' }}>
                      Please search and select a patient to view their complete medical history
                    </Typography>
                  </Box>
                )}
              </Box>
            </Box>
          )}
        </Container>
      </Box>
    </>
  );
}
