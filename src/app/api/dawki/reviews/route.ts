import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { fetchClinicalReviews, updateClinicalReview } from '@/services/javaMicroservice';
import { enforceRateLimit } from '@/services/rateLimit';
import { errorCode, safeLog } from '@/services/safeLogger';
import { currentUser } from '@/services/auth/currentUser';
import { recordOperationalEventSafe } from '@/services/operations/operationalEventStore';

const updateSchema = z.object({
  reviewId: z.string().trim().min(1),
  status: z.enum(['ACKNOWLEDGED', 'RESOLVED']),
  assignedTo: z.string().trim().min(1).max(128).optional(),
  resolution: z.string().trim().min(1).max(2000).optional(),
  overrideRecommendation: z.string().trim().min(1).max(2000).optional(),
  overrideReason: z.string().trim().min(10).max(2000).optional(),
  actorId: z.string().trim().min(1).max(128),
}).superRefine((value, context) => {
  if (value.status === 'RESOLVED' && !value.resolution) {
    context.addIssue({ code: 'custom', path: ['resolution'], message: 'A clinician resolution summary is required.' });
  }
  if (Boolean(value.overrideRecommendation) !== Boolean(value.overrideReason)) {
    context.addIssue({ code: 'custom', path: ['overrideReason'], message: 'An override recommendation and reason are required together.' });
  }
  if (value.overrideRecommendation && value.status !== 'RESOLVED') {
    context.addIssue({ code: 'custom', path: ['overrideRecommendation'], message: 'Overrides can only be recorded when resolving a review.' });
  }
});

export async function GET(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'clinical-review-read', 60);
  if (limited) return limited;
  const authenticated = await currentUser(request);
  if (!authenticated || !['clinician', 'admin'].includes(authenticated.role)) {
    return NextResponse.json({ error: 'Clinician access required.' }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status') || 'OPEN';
  const limit = Math.min(Number(searchParams.get('limit') || 50), 500);

  try {
    const reviews = await fetchClinicalReviews(status, limit);
    return NextResponse.json({ reviews }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    safeLog('warn', 'clinical_review_queue_unavailable', { error_code: errorCode(error) });
    return NextResponse.json(
      { error: 'Clinical review queue is temporarily unavailable. Do not treat an empty result as no pending reviews.' },
      { status: 503, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await enforceRateLimit(request, 'clinical-review-update', 30);
  if (limited) return limited;
  const authenticated = await currentUser(request);
  if (!authenticated || !['clinician', 'admin'].includes(authenticated.role)) {
    return NextResponse.json({ error: 'Clinician access required.' }, { status: 403 });
  }
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid clinical review update.' }, { status: 400 });
  }

  const { reviewId, ...payload } = parsed.data;
  payload.actorId = authenticated.id;
  try {
    const review = await updateClinicalReview(reviewId, payload);
    await recordOperationalEventSafe({
      type: review.status === 'RESOLVED' ? 'clinical.review.resolved' : 'clinical.review.acknowledged',
      tenantId: authenticated.tenantId, service: 'java-workflow', workflow: 'clinical_review',
      outcome: 'succeeded', correlationId: review.correlationId, subjectRef: review.reviewId,
      metadata: { priority: review.priority, status: review.status, clinical_override: Boolean(review.overrideRecommendation) },
    });
    return NextResponse.json({ review });
  } catch (error) {
    safeLog('warn', 'clinical_review_update_unavailable', { error_code: errorCode(error) });
    return NextResponse.json(
      { error: 'Clinical review was not updated. Please retry and confirm its status.' },
      { status: 503, headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' } },
    );
  }
}
