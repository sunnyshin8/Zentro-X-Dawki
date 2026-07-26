package com.zentro.scheduling.review;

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
@Table(name = "clinical_reviews")
public class ClinicalReviewEntity {

    @Id
    @Column(name = "review_id", length = 64)
    private String reviewId;

    @Column(name = "journey_id", nullable = false, unique = true, length = 64)
    private String journeyId;

    @Column(name = "correlation_id", nullable = false, length = 64)
    private String correlationId;

    @Column(name = "patient_id", nullable = false, length = 128)
    private String patientId;

    @Enumerated(EnumType.STRING)
    @Column(name = "priority", nullable = false, length = 24)
    private ClinicalReviewPriority priority;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 24)
    private ClinicalReviewStatus status;

    @Column(name = "reason", nullable = false, length = 1000)
    private String reason;

    @Column(name = "ruleset_version", nullable = false, length = 128)
    private String rulesetVersion;

    @Column(name = "assigned_to", length = 128)
    private String assignedTo;

    @Column(name = "resolution", length = 2000)
    private String resolution;

    @Column(name = "original_recommendation", nullable = false, length = 2000, updatable = false)
    private String originalRecommendation;

    @Column(name = "override_recommendation", length = 2000)
    private String overrideRecommendation;

    @Column(name = "override_reason", length = 2000)
    private String overrideReason;

    @Column(name = "metadata", length = 4000)
    private String metadata;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        if (reviewId == null || reviewId.isBlank()) {
            reviewId = "REV-" + UUID.randomUUID();
        }
        if (status == null) {
            status = ClinicalReviewStatus.OPEN;
        }
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }

    public String getReviewId() { return reviewId; }
    public String getJourneyId() { return journeyId; }
    public void setJourneyId(String journeyId) { this.journeyId = journeyId; }
    public String getCorrelationId() { return correlationId; }
    public void setCorrelationId(String correlationId) { this.correlationId = correlationId; }
    public String getPatientId() { return patientId; }
    public void setPatientId(String patientId) { this.patientId = patientId; }
    public ClinicalReviewPriority getPriority() { return priority; }
    public void setPriority(ClinicalReviewPriority priority) { this.priority = priority; }
    public ClinicalReviewStatus getStatus() { return status; }
    public void setStatus(ClinicalReviewStatus status) { this.status = status; }
    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
    public String getRulesetVersion() { return rulesetVersion; }
    public void setRulesetVersion(String rulesetVersion) { this.rulesetVersion = rulesetVersion; }
    public String getAssignedTo() { return assignedTo; }
    public void setAssignedTo(String assignedTo) { this.assignedTo = assignedTo; }
    public String getResolution() { return resolution; }
    public void setResolution(String resolution) { this.resolution = resolution; }
    public String getOriginalRecommendation() { return originalRecommendation; }
    public void setOriginalRecommendation(String originalRecommendation) { this.originalRecommendation = originalRecommendation; }
    public String getOverrideRecommendation() { return overrideRecommendation; }
    public void setOverrideRecommendation(String overrideRecommendation) { this.overrideRecommendation = overrideRecommendation; }
    public String getOverrideReason() { return overrideReason; }
    public void setOverrideReason(String overrideReason) { this.overrideReason = overrideReason; }
    public String getMetadata() { return metadata; }
    public void setMetadata(String metadata) { this.metadata = metadata; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
