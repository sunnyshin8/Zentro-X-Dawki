package com.zentro.scheduling.review;

import java.time.Instant;

public record ClinicalReviewResponse(
        String reviewId,
        String journeyId,
        String correlationId,
        String patientId,
        String priority,
        String status,
        String reason,
        String rulesetVersion,
        String assignedTo,
        String resolution,
        String originalRecommendation,
        String overrideRecommendation,
        String overrideReason,
        String metadata,
        Instant createdAt,
        Instant updatedAt
) {
    public static ClinicalReviewResponse fromEntity(ClinicalReviewEntity entity) {
        return new ClinicalReviewResponse(
                entity.getReviewId(),
                entity.getJourneyId(),
                entity.getCorrelationId(),
                entity.getPatientId(),
                entity.getPriority().name(),
                entity.getStatus().name(),
                entity.getReason(),
                entity.getRulesetVersion(),
                entity.getAssignedTo(),
                entity.getResolution(),
                entity.getOriginalRecommendation(),
                entity.getOverrideRecommendation(),
                entity.getOverrideReason(),
                entity.getMetadata(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
