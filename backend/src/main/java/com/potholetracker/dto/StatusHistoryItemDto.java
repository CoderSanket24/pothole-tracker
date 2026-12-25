package com.potholetracker.dto;

import com.potholetracker.entity.ReportStatus;
import java.time.OffsetDateTime;
import java.util.UUID;

public record StatusHistoryItemDto(
        Long id,
        ReportStatus fromStatus,
        ReportStatus toStatus,
        String note,
        UUID updatedBy,
        OffsetDateTime changedAt
) {}
