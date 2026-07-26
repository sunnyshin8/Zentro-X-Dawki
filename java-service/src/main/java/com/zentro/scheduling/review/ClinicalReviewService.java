package com.zentro.scheduling.review;

import com.zentro.scheduling.audit.AuditEventRequest;
import com.zentro.scheduling.audit.AuditService;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
public class ClinicalReviewService {

    private final ClinicalReviewRepository repository;
    private final AuditService auditService;

    public ClinicalReviewService(ClinicalReviewRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    @Transactional
    public ClinicalReviewResponse createOrGet(ClinicalReviewRequest request) {
        return repository.findByJourneyId(request.journeyId())
                .map(ClinicalReviewResponse::fromEntity)
                .orElseGet(() -> create(request));
    }

    private ClinicalReviewResponse create(ClinicalReviewRequest request) {
        ClinicalReviewEntity entity = new ClinicalReviewEntity();
        entity.setJourneyId(request.journeyId());
        entity.setCorrelationId(request.correlationId());
        entity.setPatientId(request.patientId());
        entity.setPriority(parsePriority(request.priority()));
        entity.setReason(request.reason());
        entity.setRulesetVersion(request.rulesetVersion());
        entity.setOriginalRecommendation(request.originalRecommendation());
        entity.setMetadata(request.metadata());

        try {
            ClinicalReviewEntity saved = repository.saveAndFlush(entity);
            auditService.record(new AuditEventRequest(
                    "dawki.clinical_review.created",
                    defaultString(request.actorId(), "dawki-system"),
                    "system",
                    "create_clinical_review",
                    "clinical_review",
                    saved.getReviewId(),
                    "success",
                    request.correlationId(),
                    "{\"priority\":\"" + saved.getPriority().name() + "\",\"status\":\"OPEN\"}"
            ));
            return ClinicalReviewResponse.fromEntity(saved);
        } catch (DataIntegrityViolationException conflict) {
            return repository.findByJourneyId(request.journeyId())
                    .map(ClinicalReviewResponse::fromEntity)
                    .orElseThrow(() -> conflict);
        }
    }

    @Transactional(readOnly = true)
    public List<ClinicalReviewResponse> list(String status, int limit) {
        int resolvedLimit = limit <= 0 ? 50 : Math.min(limit, 500);
        PageRequest page = PageRequest.of(0, resolvedLimit);
        List<ClinicalReviewEntity> reviews = status == null || status.isBlank() || "all".equalsIgnoreCase(status)
                ? repository.findAllByOrderByCreatedAtDesc(page)
                : repository.findAllByStatusOrderByCreatedAtDesc(parseStatus(status), page);
        return reviews.stream().map(ClinicalReviewResponse::fromEntity).toList();
    }

    @Transactional
    public ClinicalReviewResponse update(String reviewId, ClinicalReviewUpdateRequest request) {
        ClinicalReviewEntity entity = repository.findById(reviewId)
                .orElseThrow(() -> new EntityNotFoundException("Clinical review not found: " + reviewId));
        ClinicalReviewStatus previous = entity.getStatus();
        ClinicalReviewStatus next = parseStatus(request.status());
        validateTransition(previous, next);
        String overrideRecommendation = blankToNull(request.overrideRecommendation());
        String overrideReason = blankToNull(request.overrideReason());
        if (next == ClinicalReviewStatus.RESOLVED && blankToNull(request.resolution()) == null) {
            throw new IllegalArgumentException("A clinician resolution summary is required");
        }
        if ((overrideRecommendation == null) != (overrideReason == null)) {
            throw new IllegalArgumentException("An override recommendation and override reason must be supplied together");
        }
        if (overrideReason != null && overrideReason.length() < 10) {
            throw new IllegalArgumentException("Clinical override reason must contain at least 10 characters");
        }
        if (overrideRecommendation != null && next != ClinicalReviewStatus.RESOLVED) {
            throw new IllegalArgumentException("A clinical override can only be recorded when resolving a review");
        }
        entity.setStatus(next);
        entity.setAssignedTo(blankToNull(request.assignedTo()));
        entity.setResolution(blankToNull(request.resolution()));
        entity.setOverrideRecommendation(overrideRecommendation);
        entity.setOverrideReason(overrideReason);
        ClinicalReviewEntity saved = repository.save(entity);

        auditService.record(new AuditEventRequest(
                "dawki.clinical_review.updated",
                defaultString(request.actorId(), "unknown-clinician"),
                "clinician",
                "update_clinical_review",
                "clinical_review",
                saved.getReviewId(),
                "success",
                saved.getCorrelationId(),
                "{\"from\":\"" + previous.name() + "\",\"to\":\"" + next.name()
                        + "\",\"clinical_override\":" + (overrideRecommendation != null) + "}"
        ));
        return ClinicalReviewResponse.fromEntity(saved);
    }

    private static void validateTransition(ClinicalReviewStatus previous, ClinicalReviewStatus next) {
        boolean allowed = previous == next
                || (previous == ClinicalReviewStatus.OPEN && next == ClinicalReviewStatus.ACKNOWLEDGED)
                || (previous == ClinicalReviewStatus.ACKNOWLEDGED && next == ClinicalReviewStatus.RESOLVED);
        if (!allowed) {
            throw new IllegalArgumentException("Illegal clinical review transition: " + previous + " -> " + next);
        }
    }

    private static ClinicalReviewPriority parsePriority(String value) {
        try {
            return ClinicalReviewPriority.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (RuntimeException error) {
            throw new IllegalArgumentException("priority must be URGENT or EMERGENCY", error);
        }
    }

    private static ClinicalReviewStatus parseStatus(String value) {
        try {
            return ClinicalReviewStatus.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (RuntimeException error) {
            throw new IllegalArgumentException("status must be OPEN, ACKNOWLEDGED, or RESOLVED", error);
        }
    }

    private static String defaultString(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
