package com.zentro.scheduling.review;

import jakarta.validation.constraints.NotBlank;

public record ClinicalReviewUpdateRequest(
        @NotBlank String status,
        String assignedTo,
        String resolution,
        String overrideRecommendation,
        String overrideReason,
        String actorId
) {
}
