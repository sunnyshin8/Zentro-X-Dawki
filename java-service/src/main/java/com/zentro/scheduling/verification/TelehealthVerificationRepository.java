package com.zentro.scheduling.verification;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.Optional;

public interface TelehealthVerificationRepository extends JpaRepository<TelehealthVerificationEntity, String> {
    Optional<TelehealthVerificationEntity> findByJourneyId(String journeyId);
    List<TelehealthVerificationEntity> findByPatientIdOrderByUpdatedAtDesc(String patientId, Pageable pageable);
}
