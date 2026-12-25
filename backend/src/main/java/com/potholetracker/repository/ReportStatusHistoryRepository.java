package com.potholetracker.repository;

import com.potholetracker.entity.ReportStatusHistoryEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReportStatusHistoryRepository extends JpaRepository<ReportStatusHistoryEntity, Long> {
    List<ReportStatusHistoryEntity> findByReportIdOrderByChangedAtAsc(UUID reportId);
}
