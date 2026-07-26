package com.zentro.scheduling.verification;

import jakarta.validation.constraints.NotBlank;

public record TelehealthVerificationRequest(
        @NotBlank String journeyId,
        @NotBlank String correlationId,
        @NotBlank String patientId,
        @NotBlank String risk,
        @NotBlank String rulesetVersion,
        String clinicalReviewId,
        @NotBlank String roomName,
        String actorId
) {
}

