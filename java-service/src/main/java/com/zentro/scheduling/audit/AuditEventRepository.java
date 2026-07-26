package com.zentro.scheduling.audit;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AuditEventRepository extends JpaRepository<AuditEventEntity, String> {
    List<AuditEventEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);
    List<AuditEventEntity> findAllByEventHashIsNotNullOrderByCreatedAtAsc();
    Optional<AuditEventEntity> findFirstByEventHashIsNotNullOrderByCreatedAtDesc();
}
