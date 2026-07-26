package com.zentro.scheduling.audit;

import jakarta.validation.constraints.NotBlank;

public record AuditEventRequest(
        @NotBlank String eventType,
        String actorId,
        String actorRole,
        @NotBlank String action,
        String resourceType,
        String resourceId,
        String outcome,
        String correlationId,
        String metadata
) {
}
