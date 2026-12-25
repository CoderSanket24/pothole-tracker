package com.potholetracker.dto;

import com.potholetracker.entity.ReportStatus;
import com.potholetracker.entity.SeverityLevel;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record ReportDetailResponse(
        UUID id,
        String code,
        String title,
        String description,
        String landmark,
        SeverityLevel severity,
        double severityScore,
        int potholeCount,
        double maxConfidence,
        ReportStatus status,
        Double latitude,
        Double longitude,
        String address,
        String areaName,
        String originalImageUrl,
        String annotatedImageUrl,
        String repairedImageUrl,
        String modelName,
        double confThreshold,
        double inferenceMs,
        int upvotes,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt,
        OffsetDateTime resolvedAt,
        List<DetectionItemDto> detections,
        List<StatusHistoryItemDto> statusHistory
) {}
