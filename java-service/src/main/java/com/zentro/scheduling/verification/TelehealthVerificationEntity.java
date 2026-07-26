package com.zentro.scheduling.verification;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "telehealth_verifications")
public class TelehealthVerificationEntity {

    @Id
    @Column(name = "verification_id", length = 64)
    private String verificationId;

    @Column(name = "journey_id", nullable = false, unique = true, length = 64)
    private String journeyId;

    @Column(name = "correlation_id", nullable = false, length = 64)
    private String correlationId;

    @Column(name = "patient_id", nullable = false, length = 128)
    private String patientId;

    @Column(name = "risk", nullable = false, length = 24)
    private String risk;

    @Column(name = "ruleset_version", nullable = false, length = 128)
    private String rulesetVersion;

    @Column(name = "clinical_review_id", length = 64)
    private String clinicalReviewId;

    @Column(name = "room_name", nullable = false, length = 128)
    private String roomName;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private TelehealthVerificationStatus status;

    @Column(name = "clinician_id", length = 128)
    private String clinicianId;

    @Column(name = "verification_notes", length = 2000)
    private String verificationNotes;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        if (verificationId == null || verificationId.isBlank()) {
            verificationId = "TVR-" + UUID.randomUUID();
        }
        if (status == null) {
            status = TelehealthVerificationStatus.REQUESTED;
        }
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }

    public String getVerificationId() { return verificationId; }
    public void setVerificationId(String verificationId) { this.verificationId = verificationId; }
    public String getJourneyId() { return journeyId; }
    public void setJourneyId(String journeyId) { this.journeyId = journeyId; }
    public String getCorrelationId() { return correlationId; }
    public void setCorrelationId(String correlationId) { this.correlationId = correlationId; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public String getRisk() { return risk; }
    public void setRisk(String risk) { this.risk = risk; }
    public String getRulesetVersion() { return rulesetVersion; }
    public void setRulesetVersion(String rulesetVersion) { this.rulesetVersion = rulesetVersion; }
    public String getClinicalReviewId() { return clinicalReviewId; }
    public void setClinicalReviewId(String clinicalReviewId) { this.clinicalReviewId = clinicalReviewId; }
    public String getRoomName() { return roomName; }
    public void setRoomName(String roomName) { this.roomName = roomName; }
    public TelehealthVerificationStatus getStatus() { return status; }
    public void setStatus(TelehealthVerificationStatus status) { this.status = status; }
    public String getClinicianId() { return clinicianId; }
    public void setClinicianId(String clinicianId) { this.clinicianId = clinicianId; }
    public String getVerificationNotes() { return verificationNotes; }
    public void setVerificationNotes(String verificationNotes) { this.verificationNotes = verificationNotes; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}

