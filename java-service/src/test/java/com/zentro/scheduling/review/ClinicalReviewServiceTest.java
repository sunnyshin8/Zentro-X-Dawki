package com.zentro.scheduling.review;

import com.zentro.scheduling.audit.AuditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ClinicalReviewServiceTest {

    private ClinicalReviewRepository repository;
    private AuditService auditService;
    private ClinicalReviewService service;

    @BeforeEach
    void setUp() {
        repository = mock(ClinicalReviewRepository.class);
        auditService = mock(AuditService.class);
        service = new ClinicalReviewService(repository, auditService);
    }

    @Test
    void createIsIdempotentByJourneyId() {
        ClinicalReviewEntity existing = entity(ClinicalReviewStatus.OPEN);
        when(repository.findByJourneyId("journey-1")).thenReturn(Optional.of(existing));

        ClinicalReviewResponse response = service.createOrGet(request());

        assertEquals("journey-1", response.journeyId());
        verify(repository).findByJourneyId("journey-1");
    }

    @Test
    void openReviewCanBeAcknowledgedAndAudited() {
        ClinicalReviewEntity existing = entity(ClinicalReviewStatus.OPEN);
        when(repository.findById("review-1")).thenReturn(Optional.of(existing));
        when(repository.save(existing)).thenReturn(existing);

        ClinicalReviewResponse response = service.update(
                "review-1",
                new ClinicalReviewUpdateRequest("ACKNOWLEDGED", "clinician-1", null, null, null, "clinician-1")
        );

        assertEquals("ACKNOWLEDGED", response.status());
        verify(auditService).record(ArgumentMatchers.any());
    }

    @Test
    void openReviewCannotSkipDirectlyToResolved() {
        when(repository.findById("review-1")).thenReturn(Optional.of(entity(ClinicalReviewStatus.OPEN)));

        assertThrows(
                IllegalArgumentException.class,
                () -> service.update(
                        "review-1",
                        new ClinicalReviewUpdateRequest("RESOLVED", "clinician-1", "done", null, null, "clinician-1")
                )
        );
    }

    @Test
    void overrideRequiresReasonAndPreservesOriginalRecommendation() {
        ClinicalReviewEntity existing = entity(ClinicalReviewStatus.ACKNOWLEDGED);
        when(repository.findById("review-1")).thenReturn(Optional.of(existing));

        assertThrows(
                IllegalArgumentException.class,
                () -> service.update("review-1", new ClinicalReviewUpdateRequest(
                        "RESOLVED", "clinician-1", "reviewed", "route to emergency care", null, "clinician-1"
                ))
        );
        assertEquals("{\"risk\":\"urgent\"}", existing.getOriginalRecommendation());
    }

    @Test
    void resolvedOverrideStoresBothRecommendationsAndReason() {
        ClinicalReviewEntity existing = entity(ClinicalReviewStatus.ACKNOWLEDGED);
        when(repository.findById("review-1")).thenReturn(Optional.of(existing));
        when(repository.save(existing)).thenReturn(existing);

        ClinicalReviewResponse response = service.update("review-1", new ClinicalReviewUpdateRequest(
                "RESOLVED", "clinician-1", "reviewed", "different navigation outcome",
                "Symptoms changed during clinician contact", "clinician-1"
        ));

        assertEquals("{\"risk\":\"urgent\"}", response.originalRecommendation());
        assertEquals("different navigation outcome", response.overrideRecommendation());
        assertEquals("Symptoms changed during clinician contact", response.overrideReason());
    }

    private static ClinicalReviewRequest request() {
        return new ClinicalReviewRequest(
                "journey-1",
                "correlation-1",
                "patient-1",
                "URGENT",
                "Prototype rule matched",
                "rules-v1",
                "{\"risk\":\"urgent\"}",
                "{}",
                "dawki-system"
        );
    }

    private static ClinicalReviewEntity entity(ClinicalReviewStatus status) {
        ClinicalReviewEntity entity = new ClinicalReviewEntity();
        entity.setJourneyId("journey-1");
        entity.setCorrelationId("correlation-1");
        entity.setPatientId("patient-1");
        entity.setPriority(ClinicalReviewPriority.URGENT);
        entity.setStatus(status);
        entity.setReason("Prototype rule matched");
        entity.setRulesetVersion("rules-v1");
        entity.setOriginalRecommendation("{\"risk\":\"urgent\"}");
        return entity;
    }
}
