package com.zentro.scheduling.verification;

import java.time.Instant;

public record TelehealthVerificationResponse(
        String verificationId,
        String journeyId,
        String correlationId,
        String patientId,
        String risk,
        String rulesetVersion,
        String clinicalReviewId,
        String roomName,
        String status,
        String clinicianId,
        String verificationNotes,
        Instant createdAt,
        Instant updatedAt
) {
    static TelehealthVerificationResponse fromEntity(TelehealthVerificationEntity entity) {
        return new TelehealthVerificationResponse(
                entity.getVerificationId(),
                entity.getJourneyId(),
                entity.getCorrelationId(),
                entity.getPatientId(),
                entity.getRisk(),
                entity.getRulesetVersion(),
                entity.getClinicalReviewId(),
                entity.getRoomName(),
                entity.getStatus().name(),
                entity.getClinicianId(),
                entity.getVerificationNotes(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}

