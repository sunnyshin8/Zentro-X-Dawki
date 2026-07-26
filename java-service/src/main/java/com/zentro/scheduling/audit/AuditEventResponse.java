package com.zentro.scheduling.audit;

public record AuditEventResponse(
        String id,
        String eventType,
        String actorId,
        String actorRole,
        String action,
        String resourceType,
        String resourceId,
        String outcome,
        String correlationId,
        String metadata,
        String createdAt,
        String previousHash,
        String eventHash
) {
    static AuditEventResponse fromEntity(AuditEventEntity entity) {
        return new AuditEventResponse(
                entity.getId(),
                entity.getEventType(),
                entity.getActorId(),
                entity.getActorRole(),
                entity.getAction(),
                entity.getResourceType(),
                entity.getResourceId(),
                entity.getOutcome(),
                entity.getCorrelationId(),
                entity.getMetadata(),
                entity.getCreatedAt().toString(),
                entity.getPreviousHash(),
                entity.getEventHash()
        );
    }
}
