package com.potholetracker.dto;

import com.potholetracker.entity.ReportStatus;
import com.potholetracker.entity.SeverityLevel;
import java.time.OffsetDateTime;
import java.util.UUID;

public record NearbyReportDto(
        UUID id,
        String code,
        String title,
        String landmark,
        SeverityLevel severity,
        ReportStatus status,
        double latitude,
        double longitude,
        double distanceMeters,
        String annotatedImageUrl,
        OffsetDateTime createdAt
) {}
