'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Divider,
  FormControlLabel,
  Paper,
  Rating,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';

import type { DawkiFeverEvaluationResponse, DawkiRiskLevel } from '@/types/dawki';

const safetyFlags = [
  ['breathing_difficulty', 'Difficulty breathing'],
  ['confusion_or_unresponsive', 'Confusion or difficult to wake'],
  ['seizure', 'Seizure'],
  ['unable_to_keep_fluids', 'Unable to keep fluids down'],
  ['stiff_neck', 'Stiff neck'],
  ['non_blanching_rash', 'A rash that does not fade when pressed'],
  ['pregnant', 'Pregnant'],
  ['immunocompromised', 'Immunocompromised'],
] as const;

type SafetyFlag = typeof safetyFlags[number][0];

interface IntakeForm {
  ageYears: string;
  temperatureF: string;
  temperatureMethod: 'oral' | 'ear' | 'forehead' | 'armpit' | 'rectal' | 'unknown';
  durationHours: string;
  symptomProgression: 'improving' | 'unchanged' | 'worsening' | 'unknown';
  selectedSymptoms: string[];
  customSymptoms: string;
  pulseBpm: string;
  respiratoryRate: string;
  systolicBp: string;
  diastolicBp: string;
  oxygenSaturation: string;
  painScore: string;
  consent: boolean;
  flags: Record<SafetyFlag, boolean>;
}

const initialFlags = Object.fromEntries(safetyFlags.map(([name]) => [name, false])) as Record<SafetyFlag, boolean>;

const initialForm: IntakeForm = {
  ageYears: '',
  temperatureF: '',
  temperatureMethod: 'unknown',
  durationHours: '',
  symptomProgression: 'unknown',
  selectedSymptoms: [],
  customSymptoms: '',
  pulseBpm: '',
  respiratoryRate: '',
  systolicBp: '',
  diastolicBp: '',
  oxygenSaturation: '',
  painScore: '',
  consent: false,
  flags: initialFlags,
};

const commonSymptoms = [
  'Chills',
  'Cough',
  'Sore throat',
  'Headache',
  'Body aches',
  'Nausea',
  'Vomiting',
  'Diarrhea',
  'Fatigue',
] as const;

function alertSeverity(risk: DawkiRiskLevel): 'success' | 'info' | 'warning' | 'error' {
  if (risk === 'emergency') return 'error';
  if (risk === 'urgent') return 'warning';
  if (risk === 'elevated') return 'info';
  return 'success';
}

function numberOrUndefined(value: string) {
  return value.trim() === '' ? undefined : Number(value);
}

export default function DawkiFeverIntakePage() {
  const router = useRouter();
  const [form, setForm] = useState<IntakeForm>(initialForm);
  const [result, setResult] = useState<DawkiFeverEvaluationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [booking, setBooking] = useState({ date: '', time: '', clinician: 'Dr. Ananya Rao' });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [appointmentId, setAppointmentId] = useState<string | null>(null);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [telehealthConsent, setTelehealthConsent] = useState(false);
  const [feedbackRating, setFeedbackRating] = useState<number | null>(null);
  const [nextStepClear, setNextStepClear] = useState<boolean | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);
  const intakeCorrelationId = useRef(globalThis.crypto.randomUUID());
  const intakeCompleted = useRef(false);

  useEffect(() => {
    const correlationId = intakeCorrelationId.current;
    void fetch('/api/dawki/intake-events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'started', correlationId }),
      keepalive: true,
    });
    return () => {
      if (intakeCompleted.current) return;
      navigator.sendBeacon(
        '/api/dawki/intake-events',
        new Blob([JSON.stringify({ event: 'abandoned', correlationId })], { type: 'application/json' }),
      );
    };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('/api/dawki/fever', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': intakeCorrelationId.current },
        body: JSON.stringify({
          correlation_id: intakeCorrelationId.current,
          actor_id: 'PAT-SELF',
          consent: {
            granted: form.consent,
            policy_version: 'dawki-fever-mvp-v1',
            purposes: ['care_navigation'],
            captured_at: new Date().toISOString(),
          },
          intake: {
            age_years: numberOrUndefined(form.ageYears),
            temperature_f: numberOrUndefined(form.temperatureF),
            temperature_method: form.temperatureMethod,
            duration_hours: numberOrUndefined(form.durationHours),
            symptom_progression: form.symptomProgression,
            symptoms: [
              ...form.selectedSymptoms,
              ...form.customSymptoms.split(',').map((value) => value.trim()).filter(Boolean),
            ],
            pulse_bpm: numberOrUndefined(form.pulseBpm),
            respiratory_rate: numberOrUndefined(form.respiratoryRate),
            systolic_bp: numberOrUndefined(form.systolicBp),
            diastolic_bp: numberOrUndefined(form.diastolicBp),
            oxygen_saturation: numberOrUndefined(form.oxygenSaturation),
            pain_score: numberOrUndefined(form.painScore),
            ...form.flags,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.safe_next_step || 'Dawki could not evaluate this intake.');
      }
      setResult(data as DawkiFeverEvaluationResponse);
      intakeCompleted.current = true;
      setAppointmentId(null);
      setFeedbackRating(null);
      setNextStepClear(null);
      setFeedbackSubmitted(false);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Dawki could not evaluate this intake.');
    } finally {
      setLoading(false);
    }
  };

  const bookAppointment = async () => {
    if (!result || !booking.date || !booking.time) return;
    setBookingLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/clinician/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: 'PAT-SELF',
          patientName: 'Current Patient',
          patientAge: numberOrUndefined(form.ageYears) || 0,
          feverActive: true,
          feverType: 'Dawki fever intake',
          date: booking.date,
          time: booking.time,
          type: 'Dawki Fever Review',
          clinician: booking.clinician,
          department: 'General Medicine',
          location: 'Zentro Care Hub',
          notes: `Created from Dawki journey ${result.journey_id}`,
          actorId: 'PAT-SELF',
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to book the appointment.');
      setAppointmentId(data.appointment?.appointmentId || 'created');
    } catch (bookingError) {
      setError(bookingError instanceof Error ? bookingError.message : 'Unable to book the appointment.');
    } finally {
      setBookingLoading(false);
    }
  };

  const requestVideoVerification = async () => {
    if (!result || result.risk === 'emergency') return;
    if (!telehealthConsent) {
      setError('Consent is required before sharing this journey with telehealth.');
      return;
    }
    setVerificationLoading(true);
    setError(null);
    try {
      const consentResponse = await fetch('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'telehealth',
          action: 'grant',
          policyVersion: 'dawki-privacy-v1',
          correlationId: result.correlation_id,
        }),
      });
      if (!consentResponse.ok) throw new Error('Telehealth consent could not be recorded.');
      const response = await fetch('/api/dawki/telehealth-verifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          journeyId: result.journey_id,
          correlationId: result.correlation_id,
          patientId: 'PAT-SELF',
          risk: result.risk,
          rulesetVersion: result.ruleset_version,
          clinicalReviewId: result.operational_action?.review_id,
          roomName: `Dawki-${result.journey_id}`,
          actorId: 'PAT-SELF',
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.safe_next_step || 'Unable to request video verification.');
      }
      router.push(`/telehealth?verificationId=${encodeURIComponent(data.verification.verificationId)}`);
    } catch (verificationError) {
      setError(
        verificationError instanceof Error
          ? verificationError.message
          : 'Unable to request video verification.',
      );
    } finally {
      setVerificationLoading(false);
    }
  };

  const submitFeedback = async () => {
    if (!result || feedbackRating === null || nextStepClear === null) return;
    setFeedbackLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/dawki/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          journeyId: result.journey_id,
          correlationId: result.correlation_id,
          rating: feedbackRating,
          nextStepClear,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Feedback could not be recorded.');
      setFeedbackSubmitted(true);
    } catch (feedbackError) {
      setError(feedbackError instanceof Error ? feedbackError.message : 'Feedback could not be recorded.');
    } finally {
      setFeedbackLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f4f8f7', py: { xs: 3, md: 6 } }}>
      <Container maxWidth="md">
        <Stack spacing={3}>
          <Box>
            <Typography variant="h3" component="h1" fontWeight={800} color="primary.dark">
              Dawki fever intake
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              Structured care navigation with deterministic safety screening and human escalation.
            </Typography>
          </Box>

          <Alert severity="warning">
            Development prototype only. The fever rules have not been clinically approved and must not be used
            for real-patient decisions.
          </Alert>

          <Paper component="form" onSubmit={submit} elevation={2} sx={{ p: { xs: 2, md: 4 }, borderRadius: 3 }}>
            <Stack spacing={3}>
              <Typography variant="h5" fontWeight={700}>Structured intake</Typography>
              <Typography variant="body2" color="text.secondary">
                Required readings drive the safety screen. Optional vital signs improve the research-only ML shadow signal.
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  fullWidth
                  required
                  type="number"
                  label="Age in years"
                  inputProps={{ min: 0, max: 130, step: 0.01 }}
                  value={form.ageYears}
                  onChange={(event) => setForm((current) => ({ ...current, ageYears: event.target.value }))}
                />
                <TextField
                  fullWidth
                  required
                  type="number"
                  label="Temperature °F"
                  helperText="Enter the thermometer reading in Fahrenheit."
                  inputProps={{ min: 86, max: 113, step: 0.1 }}
                  value={form.temperatureF}
                  onChange={(event) => setForm((current) => ({ ...current, temperatureF: event.target.value }))}
                />
                <TextField
                  fullWidth
                  required
                  type="number"
                  label="Duration in hours"
                  inputProps={{ min: 0, max: 2160 }}
                  value={form.durationHours}
                  onChange={(event) => setForm((current) => ({ ...current, durationHours: event.target.value }))}
                />
              </Stack>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  fullWidth
                  select
                  required
                  label="How temperature was measured"
                  value={form.temperatureMethod}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    temperatureMethod: event.target.value as IntakeForm['temperatureMethod'],
                  }))}
                >
                  <MenuItem value="unknown">Not sure</MenuItem>
                  <MenuItem value="oral">Mouth / oral</MenuItem>
                  <MenuItem value="ear">Ear</MenuItem>
                  <MenuItem value="forehead">Forehead</MenuItem>
                  <MenuItem value="armpit">Armpit</MenuItem>
                  <MenuItem value="rectal">Rectal</MenuItem>
                </TextField>
                <TextField
                  fullWidth
                  select
                  required
                  label="Symptoms are"
                  value={form.symptomProgression}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    symptomProgression: event.target.value as IntakeForm['symptomProgression'],
                  }))}
                >
                  <MenuItem value="unknown">Not sure</MenuItem>
                  <MenuItem value="improving">Improving</MenuItem>
                  <MenuItem value="unchanged">About the same</MenuItem>
                  <MenuItem value="worsening">Getting worse</MenuItem>
                </TextField>
              </Stack>

              <Paper variant="outlined" sx={{ p: 2.25, bgcolor: '#f8fbfa' }}>
                <Stack spacing={2}>
                  <Box>
                    <Typography variant="subtitle1" fontWeight={700}>Optional home vital signs</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Leave a field blank if you do not have a reliable reading. Do not guess.
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
                    <TextField label="Pulse (beats/min)" type="number" inputProps={{ min: 20, max: 250 }} value={form.pulseBpm} onChange={(event) => setForm((current) => ({ ...current, pulseBpm: event.target.value }))} />
                    <TextField label="Breaths/min" type="number" inputProps={{ min: 5, max: 80 }} value={form.respiratoryRate} onChange={(event) => setForm((current) => ({ ...current, respiratoryRate: event.target.value }))} />
                    <TextField label="Oxygen saturation %" type="number" inputProps={{ min: 50, max: 100 }} value={form.oxygenSaturation} onChange={(event) => setForm((current) => ({ ...current, oxygenSaturation: event.target.value }))} />
                    <TextField label="Pain (0–10)" type="number" inputProps={{ min: 0, max: 10 }} value={form.painScore} onChange={(event) => setForm((current) => ({ ...current, painScore: event.target.value }))} />
                    <TextField label="Systolic BP" type="number" inputProps={{ min: 50, max: 260 }} value={form.systolicBp} onChange={(event) => setForm((current) => ({ ...current, systolicBp: event.target.value }))} />
                    <TextField label="Diastolic BP" type="number" inputProps={{ min: 20, max: 180 }} value={form.diastolicBp} onChange={(event) => setForm((current) => ({ ...current, diastolicBp: event.target.value }))} />
                  </Box>
                </Stack>
              </Paper>

              <Box>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>Symptoms</Typography>
                <Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
                  {commonSymptoms.map((symptom) => {
                    const selected = form.selectedSymptoms.includes(symptom);
                    return (
                      <Chip
                        key={symptom}
                        label={symptom}
                        color={selected ? 'primary' : 'default'}
                        variant={selected ? 'filled' : 'outlined'}
                        onClick={() => setForm((current) => ({
                          ...current,
                          selectedSymptoms: selected
                            ? current.selectedSymptoms.filter((value) => value !== symptom)
                            : [...current.selectedSymptoms, symptom],
                        }))}
                      />
                    );
                  })}
                </Stack>
              </Box>

              <TextField
                label="Other symptoms or custom details"
                multiline
                minRows={2}
                helperText="Separate symptoms with commas. Do not enter names, phone numbers, or addresses."
                value={form.customSymptoms}
                onChange={(event) => setForm((current) => ({ ...current, customSymptoms: event.target.value }))}
              />

              <Box>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>Safety questions</Typography>
                <Stack>
                  {safetyFlags.map(([name, label]) => (
                    <FormControlLabel
                      key={name}
                      control={
                        <Checkbox
                          checked={form.flags[name]}
                          onChange={(event) => setForm((current) => ({
                            ...current,
                            flags: { ...current.flags, [name]: event.target.checked },
                          }))}
                        />
                      }
                      label={label}
                    />
                  ))}
                </Stack>
              </Box>

              <Divider />

              <FormControlLabel
                required
                control={
                  <Checkbox
                    checked={form.consent}
                    onChange={(event) => setForm((current) => ({ ...current, consent: event.target.checked }))}
                  />
                }
                label="I consent to using this information for care navigation under the displayed prototype policy."
              />

              <Button type="submit" variant="contained" size="large" disabled={loading || !form.consent}>
                {loading ? <CircularProgress size={24} color="inherit" /> : 'Evaluate with Dawki'}
              </Button>
            </Stack>
          </Paper>

          {error && (
            <Alert severity="error">
              {error} If you believe this is an emergency, contact local emergency services immediately.
            </Alert>
          )}

          {result && (
            <Paper elevation={2} sx={{ p: { xs: 2, md: 4 }, borderRadius: 3 }}>
              <Stack spacing={2}>
                <Alert severity={alertSeverity(result.risk)}>
                  Dawki route: <strong>{result.state.replaceAll('_', ' ')}</strong> ({result.risk})
                </Alert>
                <Paper variant="outlined" sx={{ p: 2.5, borderColor: result.risk === 'emergency' ? 'error.main' : 'primary.light' }}>
                  <Stack spacing={1.25}>
                    <Typography variant="h6" fontWeight={800}>{result.immediate_action.title}</Typography>
                    {result.immediate_action.steps.map((step, index) => (
                      <Typography key={step} color="text.secondary">
                        <strong>{index + 1}.</strong> {step}
                      </Typography>
                    ))}
                    <Typography variant="caption" color="text.secondary">
                      {result.immediate_action.warning} · Action model {result.immediate_action.model_version}
                    </Typography>
                  </Stack>
                </Paper>
                {result.ml_signal && (
                  <Alert severity="info">
                    <Typography fontWeight={700}>Research ML shadow signal</Typography>
                    Recorded ED high-acuity probability: {(result.ml_signal.high_acuity_probability * 100).toFixed(1)}% ({result.ml_signal.risk_band.replaceAll('_', ' ')}).
                    {' '}This score did not change the action above. {result.ml_signal.warning}
                  </Alert>
                )}
                {result.actions.map((action) => (
                  <Box key={action.action}>
                    <Typography fontWeight={700}>{action.action.replaceAll('_', ' ')}</Typography>
                    <Typography color="text.secondary">{action.message}</Typography>
                  </Box>
                ))}
                {result.risk === 'emergency' && (
                  <Alert severity="error">
                    Do not wait for this website or a clinician callback. Contact local emergency services or go
                    to the nearest emergency department now.
                  </Alert>
                )}
                {result.operational_action?.type === 'clinical_review' && result.operational_action.persisted && (
                  <Alert severity={result.risk === 'emergency' ? 'error' : 'warning'}>
                    A {result.operational_action.priority?.toLowerCase()} clinical review was created. Reference:{' '}
                    <strong>{result.operational_action.review_id}</strong>.
                  </Alert>
                )}
                {result.operational_action?.type === 'clinical_review' && !result.operational_action.persisted && (
                  <Alert severity="error">
                    The automatic clinical queue is unavailable. Contact the clinic directly; for an emergency,
                    contact local emergency services immediately.
                  </Alert>
                )}
                {result.risk !== 'emergency' && (
                  <Paper variant="outlined" sx={{ p: 2, borderColor: 'primary.light' }}>
                    <Stack spacing={1.5}>
                      <Typography variant="h6" fontWeight={700}>Verify this result with a doctor</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Send this journey’s risk, ruleset, and review reference to the telehealth screen for a
                        clinician video consultation. Dawki remains unverified until the clinician records an outcome.
                      </Typography>
                      <FormControlLabel
                        control={<Checkbox checked={telehealthConsent} onChange={(event) => setTelehealthConsent(event.target.checked)} />}
                        label="I consent to share this journey with a clinician for telehealth verification."
                      />
                      <Box>
                        <Button
                          variant="contained"
                          startIcon={<VideocamIcon />}
                          onClick={requestVideoVerification}
                          disabled={verificationLoading || !telehealthConsent}
                        >
                          {verificationLoading ? <CircularProgress size={22} color="inherit" /> : 'Verify by video call'}
                        </Button>
                      </Box>
                    </Stack>
                  </Paper>
                )}
                {result.actions.some((action) => action.action === 'offer_appointment') && (
                  <Paper variant="outlined" sx={{ p: 2 }}>
                    <Stack spacing={2}>
                      <Typography variant="h6" fontWeight={700}>Book a Java-scheduled appointment</Typography>
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                        <TextField
                          fullWidth
                          required
                          type="date"
                          label="Appointment date"
                          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: new Date().toISOString().split('T')[0] } }}
                          value={booking.date}
                          onChange={(event) => setBooking((current) => ({ ...current, date: event.target.value }))}
                        />
                        <TextField
                          fullWidth
                          required
                          type="time"
                          label="Appointment time"
                          slotProps={{ inputLabel: { shrink: true } }}
                          value={booking.time}
                          onChange={(event) => setBooking((current) => ({ ...current, time: event.target.value }))}
                        />
                        <TextField
                          fullWidth
                          label="Clinician"
                          value={booking.clinician}
                          onChange={(event) => setBooking((current) => ({ ...current, clinician: event.target.value }))}
                        />
                      </Stack>
                      <Button
                        variant="contained"
                        onClick={bookAppointment}
                        disabled={bookingLoading || !booking.date || !booking.time}
                      >
                        {bookingLoading ? <CircularProgress size={22} color="inherit" /> : 'Book appointment'}
                      </Button>
                      {appointmentId && (
                        <Alert severity="success">Appointment created in Java scheduling: {appointmentId}</Alert>
                      )}
                    </Stack>
                  </Paper>
                )}
                {!result.audit_persisted && (
                  <Alert severity="warning">The evaluation completed, but audit persistence is degraded.</Alert>
                )}
                <Paper variant="outlined" sx={{ p: 2.25, bgcolor: '#f7faf9' }}>
                  {feedbackSubmitted ? (
                    <Alert severity="success">Thank you. Your structured feedback was recorded without free-text health information.</Alert>
                  ) : (
                    <Stack spacing={1.5}>
                      <Typography variant="h6" fontWeight={700}>Help us evaluate this pilot</Typography>
                      <Typography variant="body2" color="text.secondary">Rate the experience. Do not include medical details; this form intentionally accepts no free text.</Typography>
                      <Box>
                        <Typography component="legend" variant="body2">Overall experience</Typography>
                        <Rating value={feedbackRating} onChange={(_, value) => setFeedbackRating(value)} />
                      </Box>
                      <Box>
                        <Typography variant="body2" sx={{ mb: 1 }}>Did Dawki make the next step clear?</Typography>
                        <Stack direction="row" spacing={1}>
                          <Chip label="Yes" clickable color={nextStepClear === true ? 'primary' : 'default'} variant={nextStepClear === true ? 'filled' : 'outlined'} onClick={() => setNextStepClear(true)} />
                          <Chip label="No" clickable color={nextStepClear === false ? 'primary' : 'default'} variant={nextStepClear === false ? 'filled' : 'outlined'} onClick={() => setNextStepClear(false)} />
                        </Stack>
                      </Box>
                      <Box><Button variant="outlined" disabled={feedbackLoading || feedbackRating === null || nextStepClear === null} onClick={() => void submitFeedback()}>{feedbackLoading ? <CircularProgress size={20} /> : 'Submit feedback'}</Button></Box>
                    </Stack>
                  )}
                </Paper>
                <Typography variant="body2" color="text.secondary">{result.disclaimer}</Typography>
                <Typography variant="caption" color="text.secondary">
                  Journey {result.journey_id} · Rules {result.ruleset_version}
                </Typography>
              </Stack>
            </Paper>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
