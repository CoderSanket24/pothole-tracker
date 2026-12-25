package com.potholetracker.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record CreateReportRequest(
        @NotNull(message = "detectionId is required")
        UUID detectionId,

        @Size(max = 160, message = "title must be at most 160 characters")
        String title,

        @Size(max = 2000, message = "description must be at most 2000 characters")
        String description,

        @Size(max = 255, message = "landmark must be at most 255 characters")
        String landmark,

        @DecimalMin(value = "-90.0", message = "latitude must be >= -90")
        @DecimalMax(value = "90.0", message = "latitude must be <= 90")
        Double latitude,

        @DecimalMin(value = "-180.0", message = "longitude must be >= -180")
        @DecimalMax(value = "180.0", message = "longitude must be <= 180")
        Double longitude,

        @Size(max = 500, message = "address must be at most 500 characters")
        String address,

        @Size(max = 120, message = "areaName must be at most 120 characters")
        String areaName
) {}
