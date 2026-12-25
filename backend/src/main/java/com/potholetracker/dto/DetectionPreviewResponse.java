package com.potholetracker.dto;

import com.potholetracker.entity.SeverityLevel;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record DetectionPreviewResponse(
        UUID detectionId,
        int potholeCount,
        SeverityLevel severity,
        double severityScore,
        double maxConfidence,
        List<BoundingBoxDto> boxes,
        String modelName,
        double confThreshold,
        double inferenceMs,
        int imageWidth,
        int imageHeight,
        CoordinatesDto exifGps,
        boolean originalRotated,
        String originalImageUrl,
        String annotatedImageUrl,
        OffsetDateTime expiresAt
) {}
