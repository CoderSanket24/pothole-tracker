package com.potholetracker.service;

import com.potholetracker.dto.StatsResponse;
import com.potholetracker.repository.ReportRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StatsService {

    private final ReportRepository reportRepository;

    public StatsService(ReportRepository reportRepository) {
        this.reportRepository = reportRepository;
    }

    @Transactional(readOnly = true)
    public StatsResponse getStats(int days) {
        int safeDays = Math.max(1, Math.min(365, days));
        Object[] row = reportRepository.fetchSummaryStatsRaw().getFirst();

        long total = toLong(row[0]);
        long open = toLong(row[1]);
        long verified = toLong(row[2]);
        long inProgress = toLong(row[3]);
        long resolved = toLong(row[4]);
        long rejected = toLong(row[5]);
        long highOpen = toLong(row[6]);
        long totalPotholes = toLong(row[7]);
        Double avgResHours = row[8] != null ? round2(((Number) row[8]).doubleValue()) : null;
        long low = toLong(row[9]);
        long medium = toLong(row[10]);
        long high = toLong(row[11]);

        Map<String, Long> byStatus = new LinkedHashMap<>();
        byStatus.put("OPEN", open);
        byStatus.put("VERIFIED", verified);
        byStatus.put("IN_PROGRESS", inProgress);
        byStatus.put("RESOLVED", resolved);
        byStatus.put("REJECTED", rejected);

        Map<String, Long> bySeverity = new LinkedHashMap<>();
        bySeverity.put("LOW", low);
        bySeverity.put("MEDIUM", medium);
        bySeverity.put("HIGH", high);

        OffsetDateTime since = OffsetDateTime.now(ZoneOffset.UTC).minusDays(safeDays);
        List<StatsResponse.DailyTrendPoint> trend = reportRepository.fetchDailyTrendRaw(since).stream()
                .map(r -> new StatsResponse.DailyTrendPoint(String.valueOf(r[0]), toLong(r[1])))
                .toList();

        List<StatsResponse.AreaHotspot> topAreas = reportRepository.fetchTopAreasRaw().stream()
                .map(r -> new StatsResponse.AreaHotspot(String.valueOf(r[0]), toLong(r[1]), toLong(r[2])))
                .toList();

        return new StatsResponse(
                total,
                open,
                verified,
                inProgress,
                resolved,
                rejected,
                highOpen,
                totalPotholes,
                avgResHours,
                byStatus,
                bySeverity,
                trend,
                topAreas
        );
    }

    private long toLong(Object value) {
        return value instanceof Number n ? n.longValue() : 0L;
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
