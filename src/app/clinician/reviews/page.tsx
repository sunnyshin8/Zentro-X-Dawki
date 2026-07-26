'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  FormControlLabel,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

import type { JavaClinicalReview } from '@/services/javaMicroservice';

export default function ClinicalReviewsPage() {
  const [reviews, setReviews] = useState<JavaClinicalReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, {
    resolution: string; isOverride: boolean; overrideRecommendation: string; overrideReason: string;
  }>>({});

  const draftFor = (reviewId: string) => drafts[reviewId] || {
    resolution: '', isOverride: false, overrideRecommendation: '', overrideReason: '',
  };

  const setDraft = (reviewId: string, patch: Partial<ReturnType<typeof draftFor>>) => {
    setDrafts((current) => ({ ...current, [reviewId]: { ...draftFor(reviewId), ...patch } }));
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/dawki/reviews?status=all', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load clinical reviews.');
      setReviews(data.reviews);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load clinical reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const update = async (review: JavaClinicalReview, status: 'ACKNOWLEDGED' | 'RESOLVED') => {
    try {
      const draft = draftFor(review.reviewId);
      if (status === 'RESOLVED' && !draft.resolution.trim()) {
        setError('Enter a clinician resolution summary before resolving the review.');
        return;
      }
      if (status === 'RESOLVED' && draft.isOverride
        && (!draft.overrideRecommendation.trim() || draft.overrideReason.trim().length < 10)) {
        setError('An override requires the changed recommendation and a reason of at least 10 characters.');
        return;
      }
      const response = await fetch('/api/dawki/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewId: review.reviewId,
          status,
          assignedTo: 'CLINICIAN-DEMO',
          actorId: 'CLINICIAN-DEMO',
          resolution: status === 'RESOLVED' ? draft.resolution.trim() : undefined,
          overrideRecommendation: status === 'RESOLVED' && draft.isOverride
            ? draft.overrideRecommendation.trim() : undefined,
          overrideReason: status === 'RESOLVED' && draft.isOverride ? draft.overrideReason.trim() : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to update clinical review.');
      await load();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Unable to update clinical review.');
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f5f7fa', py: 5 }}>
      <Container maxWidth="lg">
        <Stack spacing={3}>
          <Box>
            <Typography variant="h3" fontWeight={800}>Dawki clinical review queue</Typography>
            <Typography color="text.secondary">Persisted urgent and emergency workflow escalations.</Typography>
          </Box>
          <Button href="/clinician/health-records" variant="outlined">Open uploaded-document review</Button>
          <Alert severity="warning">Development queue only. Authentication and production RBAC remain required.</Alert>
          {error && <Alert severity="error">{error}</Alert>}
          {loading ? <CircularProgress /> : reviews.length === 0 ? (
            <Alert severity="info">No clinical review cases are available.</Alert>
          ) : reviews.map((review) => (
            <Paper key={review.reviewId} sx={{ p: 3, borderLeft: 6, borderColor: review.priority === 'EMERGENCY' ? 'error.main' : 'warning.main' }}>
              <Stack spacing={2}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                  <Typography variant="h6" fontWeight={700}>{review.reviewId}</Typography>
                  <Chip label={review.priority} color={review.priority === 'EMERGENCY' ? 'error' : 'warning'} />
                  <Chip label={review.status} variant="outlined" />
                </Stack>
                <Typography>{review.reason}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Patient {review.patientId} · Journey {review.journeyId} · {new Date(review.createdAt).toLocaleString()}
                </Typography>
                <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.50' }}>
                  <Typography variant="caption" color="text.secondary">Original Dawki recommendation (immutable)</Typography>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{review.originalRecommendation}</Typography>
                </Paper>
                {review.overrideRecommendation && (
                  <Alert severity="info">
                    Clinician override: {review.overrideRecommendation}<br />Reason: {review.overrideReason}
                  </Alert>
                )}
                {review.status === 'ACKNOWLEDGED' && (
                  <Stack spacing={1.5}>
                    <TextField
                      label="Clinician resolution summary"
                      required multiline minRows={2}
                      value={draftFor(review.reviewId).resolution}
                      onChange={(event) => setDraft(review.reviewId, { resolution: event.target.value })}
                    />
                    <FormControlLabel
                      control={<Checkbox checked={draftFor(review.reviewId).isOverride}
                        onChange={(event) => setDraft(review.reviewId, { isOverride: event.target.checked })} />}
                      label="This changes or overrides Dawki's original recommendation"
                    />
                    {draftFor(review.reviewId).isOverride && (
                      <>
                        <TextField label="Changed recommendation" required
                          value={draftFor(review.reviewId).overrideRecommendation}
                          onChange={(event) => setDraft(review.reviewId, { overrideRecommendation: event.target.value })} />
                        <TextField label="Reason for override" required multiline minRows={2}
                          helperText="Required audit record; minimum 10 characters."
                          value={draftFor(review.reviewId).overrideReason}
                          onChange={(event) => setDraft(review.reviewId, { overrideReason: event.target.value })} />
                      </>
                    )}
                  </Stack>
                )}
                <Stack direction="row" spacing={1}>
                  {review.status === 'OPEN' && (
                    <Button variant="contained" onClick={() => update(review, 'ACKNOWLEDGED')}>Acknowledge</Button>
                  )}
                  {review.status === 'ACKNOWLEDGED' && (
                    <Button variant="contained" color="success" onClick={() => update(review, 'RESOLVED')}>Resolve</Button>
                  )}
                </Stack>
              </Stack>
            </Paper>
          ))}
        </Stack>
      </Container>
    </Box>
  );
}
