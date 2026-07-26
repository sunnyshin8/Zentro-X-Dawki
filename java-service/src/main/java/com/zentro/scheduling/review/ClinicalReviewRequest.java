package com.zentro.scheduling.review;

import jakarta.validation.constraints.NotBlank;

public record ClinicalReviewRequest(
        @NotBlank String journeyId,
        @NotBlank String correlationId,
        @NotBlank String patientId,
        @NotBlank String priority,
        @NotBlank String reason,
        @NotBlank String rulesetVersion,
        @NotBlank String originalRecommendation,
        String metadata,
        String actorId
) {
}
