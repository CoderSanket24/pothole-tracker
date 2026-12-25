package com.potholetracker.repository;

import com.potholetracker.entity.StagedDetectionEntity;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StagedDetectionRepository extends JpaRepository<StagedDetectionEntity, UUID> {
    List<StagedDetectionEntity> findByExpiresAtBefore(OffsetDateTime cutoff);
}
