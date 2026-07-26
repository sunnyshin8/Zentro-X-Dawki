package com.zentro.scheduling.audit;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AuditIntegrityTest {

    @Test
    void sanitizerRemovesCommonPhiFromMetadata() {
        String input = "{\"email\":\"patient@example.com\",\"phone\":\"+91 98765 43210\","
                + "\"symptoms\":\"fever for two days\",\"workflow\":\"triage\"}";

        String sanitized = AuditMetadataSanitizer.sanitize(input);

        assertFalse(sanitized.contains("patient@example.com"));
        assertFalse(sanitized.contains("98765"));
        assertFalse(sanitized.contains("fever for two days"));
        assertTrue(sanitized.contains("triage"));
    }

    @Test
    void hashChainDetectsMutation() {
        AuditEventEntity first = event("created", AuditIntegrity.GENESIS);
        first.setEventHash(AuditIntegrity.eventHash(first));
        AuditEventEntity second = event("reviewed", first.getEventHash());
        second.setEventHash(AuditIntegrity.eventHash(second));

        assertTrue(AuditIntegrity.verify(List.of(first, second)));
        first.setAction("tampered");
        assertFalse(AuditIntegrity.verify(List.of(first, second)));
    }

    private static AuditEventEntity event(String action, String previousHash) {
        AuditEventEntity event = new AuditEventEntity();
        event.setEventType("test");
        event.setActorId("actor-1");
        event.setActorRole("clinician");
        event.setAction(action);
        event.setResourceType("review");
        event.setResourceId("resource-1");
        event.setOutcome("success");
        event.setCorrelationId("correlation-1");
        event.setMetadata("{\"workflow\":\"test\"}");
        event.setPreviousHash(previousHash);
        event.prepareForHash();
        return event;
    }
}
