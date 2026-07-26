package com.zentro.scheduling.verification;

import jakarta.validation.constraints.NotBlank;

public record TelehealthVerificationUpdateRequest(
        @NotBlank String status,
        @NotBlank String clinicianId,
        String verificationNotes,
        String actorId
) {
}

