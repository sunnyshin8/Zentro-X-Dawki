package com.zentro.scheduling.verification;

import com.zentro.scheduling.audit.AuditEventRequest;
import com.zentro.scheduling.audit.AuditService;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.List;

@Service
public class TelehealthVerificationService {

    private final TelehealthVerificationRepository repository;
    private final AuditService auditService;

    public TelehealthVerificationService(TelehealthVerificationRepository repository, AuditService auditService) {
        this.repository = repository;
        this.auditService = auditService;
    }

    @Transactional
    public TelehealthVerificationResponse createOrGet(TelehealthVerificationRequest request) {
        return repository.findByJourneyId(request.journeyId())
                .map(TelehealthVerificationResponse::fromEntity)
                .orElseGet(() -> create(request));
    }

    private TelehealthVerificationResponse create(TelehealthVerificationRequest request) {
        if ("emergency".equalsIgnoreCase(request.risk())) {
            throw new IllegalArgumentException("Emergency journeys must not wait for telehealth verification");
        }

        TelehealthVerificationEntity entity = new TelehealthVerificationEntity();
        entity.setJourneyId(request.journeyId());
        entity.setCorrelationId(request.correlationId());
        entity.setPatientId(request.patientId());
        entity.setRisk(request.risk().trim().toLowerCase(Locale.ROOT));
        entity.setRulesetVersion(request.rulesetVersion());
        entity.setClinicalReviewId(blankToNull(request.clinicalReviewId()));
        entity.setRoomName(request.roomName());

        try {
            TelehealthVerificationEntity saved = repository.saveAndFlush(entity);
            auditService.record(new AuditEventRequest(
                    "dawki.telehealth_verification.requested",
                    defaultString(request.actorId(), request.patientId()),
                    "patient",
                    "request_telehealth_verification",
                    "telehealth_verification",
                    saved.getVerificationId(),
                    "success",
                    request.correlationId(),
                    "{\"journey_id\":\"" + request.journeyId() + "\",\"status\":\"REQUESTED\"}"
            ));
            return TelehealthVerificationResponse.fromEntity(saved);
        } catch (DataIntegrityViolationException conflict) {
            return repository.findByJourneyId(request.journeyId())
                    .map(TelehealthVerificationResponse::fromEntity)
                    .orElseThrow(() -> conflict);
        }
    }

    @Transactional(readOnly = true)
    public TelehealthVerificationResponse get(String verificationId) {
        return TelehealthVerificationResponse.fromEntity(repository.findById(verificationId)
                .orElseThrow(() -> new EntityNotFoundException("Telehealth verification not found: " + verificationId)));
    }

    @Transactional(readOnly = true)
    public List<TelehealthVerificationResponse> listForPatient(String patientId, int limit) {
        if (patientId == null || patientId.isBlank()) {
            throw new IllegalArgumentException("patientId is required");
        }
        int resolvedLimit = Math.min(Math.max(limit, 1), 100);
        return repository.findByPatientIdOrderByUpdatedAtDesc(patientId.trim(), PageRequest.of(0, resolvedLimit))
                .stream()
                .map(TelehealthVerificationResponse::fromEntity)
                .toList();
    }

    @Transactional
    public TelehealthVerificationResponse update(String verificationId, TelehealthVerificationUpdateRequest request) {
        TelehealthVerificationEntity entity = repository.findById(verificationId)
                .orElseThrow(() -> new EntityNotFoundException("Telehealth verification not found: " + verificationId));
        TelehealthVerificationStatus previous = entity.getStatus();
        TelehealthVerificationStatus next = parseStatus(request.status());
        validateTransition(previous, next);

        if ((next == TelehealthVerificationStatus.VERIFIED || next == TelehealthVerificationStatus.NEEDS_FOLLOW_UP)
                && (request.verificationNotes() == null || request.verificationNotes().isBlank())) {
            throw new IllegalArgumentException("A clinician note is required to complete verification");
        }

        entity.setStatus(next);
        entity.setClinicianId(request.clinicianId());
        entity.setVerificationNotes(blankToNull(request.verificationNotes()));
        TelehealthVerificationEntity saved = repository.saveAndFlush(entity);

        auditService.record(new AuditEventRequest(
                "dawki.telehealth_verification.updated",
                defaultString(request.actorId(), request.clinicianId()),
                "clinician",
                "update_telehealth_verification",
                "telehealth_verification",
                saved.getVerificationId(),
                "success",
                saved.getCorrelationId(),
                "{\"from\":\"" + previous.name() + "\",\"to\":\"" + next.name() + "\"}"
        ));
        return TelehealthVerificationResponse.fromEntity(saved);
    }

    private static void validateTransition(TelehealthVerificationStatus previous, TelehealthVerificationStatus next) {
        boolean allowed = previous == next
                || (previous == TelehealthVerificationStatus.REQUESTED && next == TelehealthVerificationStatus.IN_CONSULTATION)
                || (previous == TelehealthVerificationStatus.IN_CONSULTATION
                    && (next == TelehealthVerificationStatus.VERIFIED
                        || next == TelehealthVerificationStatus.NEEDS_FOLLOW_UP));
        if (!allowed) {
            throw new IllegalArgumentException("Illegal telehealth verification transition: " + previous + " -> " + next);
        }
    }

    private static TelehealthVerificationStatus parseStatus(String value) {
        try {
            return TelehealthVerificationStatus.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (RuntimeException error) {
            throw new IllegalArgumentException(
                    "status must be REQUESTED, IN_CONSULTATION, VERIFIED, or NEEDS_FOLLOW_UP",
                    error
            );
        }
    }

    private static String defaultString(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
