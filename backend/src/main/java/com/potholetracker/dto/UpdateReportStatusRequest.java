package com.potholetracker.dto;

import com.potholetracker.entity.ReportStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateReportStatusRequest(
        @NotNull(message = "status is required")
        ReportStatus status,

        @Size(max = 1000, message = "note must be at most 1000 characters")
        String note
) {}
