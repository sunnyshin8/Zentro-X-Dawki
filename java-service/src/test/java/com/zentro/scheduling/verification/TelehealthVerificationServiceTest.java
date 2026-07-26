package com.zentro.scheduling.verification;

import com.zentro.scheduling.audit.AuditService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentMatchers;
import org.springframework.data.domain.PageRequest;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TelehealthVerificationServiceTest {

    private TelehealthVerificationRepository repository;
    private AuditService auditService;
    private TelehealthVerificationService service;

    @BeforeEach
    void setUp() {
        repository = mock(TelehealthVerificationRepository.class);
        auditService = mock(AuditService.class);
        service = new TelehealthVerificationService(repository, auditService);
    }

    @Test
    void requestedVerificationCanEnterConsultation() {
        TelehealthVerificationEntity entity = entity(TelehealthVerificationStatus.REQUESTED);
        when(repository.findById("TVR-1")).thenReturn(Optional.of(entity));
        when(repository.saveAndFlush(entity)).thenReturn(entity);

        TelehealthVerificationResponse response = service.update(
                "TVR-1",
                new TelehealthVerificationUpdateRequest("IN_CONSULTATION", "DOC-1", null, "DOC-1")
        );

        assertEquals("IN_CONSULTATION", response.status());
        verify(auditService).record(ArgumentMatchers.any());
    }

    @Test
    void consultationCanBeVerifiedWithClinicianNote() {
        TelehealthVerificationEntity entity = entity(TelehealthVerificationStatus.IN_CONSULTATION);
        when(repository.findById("TVR-1")).thenReturn(Optional.of(entity));
        when(repository.saveAndFlush(entity)).thenReturn(entity);

        TelehealthVerificationResponse response = service.update(
                "TVR-1",
                new TelehealthVerificationUpdateRequest("VERIFIED", "DOC-1", "Reviewed during video call", "DOC-1")
        );

        assertEquals("VERIFIED", response.status());
    }

    @Test
    void verificationRequiresClinicianNote() {
        when(repository.findById("TVR-1"))
                .thenReturn(Optional.of(entity(TelehealthVerificationStatus.IN_CONSULTATION)));

        assertThrows(IllegalArgumentException.class, () -> service.update(
                "TVR-1",
                new TelehealthVerificationUpdateRequest("VERIFIED", "DOC-1", "", "DOC-1")
        ));
    }

    @Test
    void requestedVerificationCannotSkipConsultation() {
        when(repository.findById("TVR-1"))
                .thenReturn(Optional.of(entity(TelehealthVerificationStatus.REQUESTED)));

        assertThrows(IllegalArgumentException.class, () -> service.update(
                "TVR-1",
                new TelehealthVerificationUpdateRequest("VERIFIED", "DOC-1", "Reviewed", "DOC-1")
        ));
    }

    @Test
    void emergencyJourneyCannotCreateTelehealthWaitPath() {
        when(repository.findByJourneyId("journey-1")).thenReturn(Optional.empty());
        TelehealthVerificationRequest request = new TelehealthVerificationRequest(
                "journey-1", "correlation-1", "patient-1", "emergency", "rules-v1", null,
                "Dawki-journey-1", "patient-1"
        );

        assertThrows(IllegalArgumentException.class, () -> service.createOrGet(request));
    }

    @Test
    void patientHistoryIsQueriedOnlyForTheRequestedOwner() {
        TelehealthVerificationEntity patientRecord = entity(TelehealthVerificationStatus.VERIFIED);
        patientRecord.setVerificationNotes("Hydration plan reviewed; follow up if symptoms worsen.");
        when(repository.findByPatientIdOrderByUpdatedAtDesc("patient-1", PageRequest.of(0, 25)))
                .thenReturn(List.of(patientRecord));

        List<TelehealthVerificationResponse> history = service.listForPatient("patient-1", 25);

        assertEquals(1, history.size());
        assertEquals("patient-1", history.get(0).patientId());
        assertEquals("Hydration plan reviewed; follow up if symptoms worsen.", history.get(0).verificationNotes());
        verify(repository).findByPatientIdOrderByUpdatedAtDesc("patient-1", PageRequest.of(0, 25));
    }

    private static TelehealthVerificationEntity entity(TelehealthVerificationStatus status) {
        TelehealthVerificationEntity entity = new TelehealthVerificationEntity();
        entity.setVerificationId("TVR-1");
        entity.setJourneyId("journey-1");
        entity.setCorrelationId("correlation-1");
        entity.setPatientId("patient-1");
        entity.setRisk("routine");
        entity.setRulesetVersion("rules-v1");
        entity.setRoomName("Dawki-journey-1");
        entity.setStatus(status);
        return entity;
    }
}
