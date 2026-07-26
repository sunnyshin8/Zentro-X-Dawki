package com.zentro.scheduling.audit;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AuditService {

    private final AuditEventRepository repository;

    public AuditService(AuditEventRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public synchronized AuditEventResponse record(AuditEventRequest request) {
        AuditEventEntity entity = new AuditEventEntity();
        entity.setEventType(request.eventType());
        entity.setActorId(defaultString(request.actorId(), "anonymous"));
        entity.setActorRole(defaultString(request.actorRole(), "user"));
        entity.setAction(request.action());
        entity.setResourceType(defaultString(request.resourceType(), "unknown"));
        entity.setResourceId(request.resourceId());
        entity.setOutcome(defaultString(request.outcome(), "success"));
        entity.setCorrelationId(request.correlationId());
        entity.setMetadata(AuditMetadataSanitizer.sanitize(request.metadata()));
        entity.prepareForHash();
        String previousHash = repository.findFirstByEventHashIsNotNullOrderByCreatedAtDesc()
                .map(AuditEventEntity::getEventHash)
                .orElse(AuditIntegrity.GENESIS);
        entity.setPreviousHash(previousHash);
        entity.setEventHash(AuditIntegrity.eventHash(entity));
        return AuditEventResponse.fromEntity(repository.save(entity));
    }

    @Transactional(readOnly = true)
    public List<AuditEventEntity> exportEvents() {
        return repository.findAllByEventHashIsNotNullOrderByCreatedAtAsc();
    }

    @Transactional(readOnly = true)
    public List<AuditEventResponse> list(int limit) {
        int resolvedLimit = limit <= 0 ? 50 : Math.min(limit, 500);
        return repository.findAllByOrderByCreatedAtDesc(PageRequest.of(0, resolvedLimit))
                .stream()
                .map(AuditEventResponse::fromEntity)
                .toList();
    }

    private static String defaultString(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }
}
