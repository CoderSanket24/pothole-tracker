package com.potholetracker.dto;

import java.util.List;
import java.util.Map;

public record StatsResponse(
        long totalReports,
        long openReports,
        long verifiedReports,
        long inProgressReports,
        long resolvedReports,
        long rejectedReports,
        long highSeverityOpen,
        long totalPotholesDetected,
        Double avgResolutionHours,
        Map<String, Long> byStatus,
        Map<String, Long> bySeverity,
        List<DailyTrendPoint> dailyTrend,
        List<AreaHotspot> topAreas
) {
    public record DailyTrendPoint(String date, long count) {}
    public record AreaHotspot(String areaName, long count, long highSeverityCount) {}
}
