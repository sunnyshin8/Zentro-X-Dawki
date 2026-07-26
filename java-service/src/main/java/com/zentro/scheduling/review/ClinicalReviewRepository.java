package com.zentro.scheduling.review;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ClinicalReviewRepository extends JpaRepository<ClinicalReviewEntity, String> {
    Optional<ClinicalReviewEntity> findByJourneyId(String journeyId);
    List<ClinicalReviewEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);
    List<ClinicalReviewEntity> findAllByStatusOrderByCreatedAtDesc(ClinicalReviewStatus status, Pageable pageable);
}

