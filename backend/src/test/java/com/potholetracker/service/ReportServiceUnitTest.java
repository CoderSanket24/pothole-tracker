package com.potholetracker.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.potholetracker.config.AppProperties;
import com.potholetracker.dto.CreateReportRequest;
import com.potholetracker.dto.ReportSummaryResponse;
import com.potholetracker.entity.ReportStatus;
import com.potholetracker.entity.SeverityLevel;
import com.potholetracker.entity.StagedDetectionEntity;
import com.potholetracker.exception.ApiException;
import com.potholetracker.repository.ReportRepository;
import com.potholetracker.repository.ReportStatusHistoryRepository;
import com.potholetracker.repository.StagedDetectionRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.ObjectMapper;

class ReportServiceUnitTest {

    private ReportRepository reportRepository;
    private StagedDetectionRepository stagedRepository;
    private StorageService storageService;
    private ReportService reportService;

    @BeforeEach
    void setUp() {
        reportRepository = mock(ReportRepository.class);
        ReportStatusHistoryRepository historyRepository = mock(ReportStatusHistoryRepository.class);
        stagedRepository = mock(StagedDetectionRepository.class);
        storageService = mock(StorageService.class);

        AppProperties props = new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.MlService("http://127.0.0.1:8001", "k", 3000, 15000),
                new AppProperties.Storage("./target/unused-test-media", 10, 24),
                new AppProperties.Geocoding(false, "https://nominatim.openstreetmap.org", "ua", 3000),
                new AppProperties.Security("s".repeat(32), 60, "admin", "secret"),
                new AppProperties.RateLimit(15, 60)
        );
        reportService = new ReportService(
                reportRepository,
                historyRepository,
                stagedRepository,
                storageService,
                new ReportStateMachine(),
                props,
                new ObjectMapper()
        );
    }

    @Test
    void csvExportNeutralizesFormulaInjectionAndEscapesQuotes() {
        ReportSummaryResponse hostile = new ReportSummaryResponse(
                UUID.randomUUID(),
                "PH-2026-0001",
                "Title",
                "=CMD|' /C calc'!A0",
                SeverityLevel.HIGH,
                80.0,
                2,
                0.91,
                ReportStatus.OPEN,
                18.52,
                73.85,
                "addr",
                "@SUM(1,2) \"quoted\"",
                "/api/media/reports/a.jpg",
                "/api/media/reports/b.jpg",
                "best.pt",
                3,
                OffsetDateTime.parse("2026-12-26T00:00:00Z"),
                OffsetDateTime.parse("2026-12-26T00:00:00Z"),
                null
        );

        String csv = reportService.formatCsv(List.of(hostile));
        assertThat(csv).contains("\"'=CMD|' /C calc'!A0\"");
        assertThat(csv).contains("\"'@SUM(1,2) \"\"quoted\"\"\"");
    }

    @Test
    void createFromStagedRejectsIncompleteCoordinates() {
        CreateReportRequest req = new CreateReportRequest(
                UUID.randomUUID(), null, null, null, 18.52, null, null, null
        );
        assertThatThrownBy(() -> reportService.createFromStaged(req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
        verify(stagedRepository, never()).findById(any());
    }

    @Test
    void createFromStagedRejectsExpiredPreviewWith410() {
        UUID detId = UUID.randomUUID();
        StagedDetectionEntity expired = new StagedDetectionEntity(
                detId, "orig.jpg", "ann.jpg", "[]",
                SeverityLevel.LOW, 0.0, 0, 0.0,
                "best.pt", 0.25, 100.0, 640, 480,
                null, null,
                OffsetDateTime.now(ZoneOffset.UTC).minusHours(1),
                OffsetDateTime.now(ZoneOffset.UTC).minusHours(25)
        );
        when(stagedRepository.findById(detId)).thenReturn(Optional.of(expired));

        CreateReportRequest req = new CreateReportRequest(detId, null, null, null, null, null, null, null);
        assertThatThrownBy(() -> reportService.createFromStaged(req))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.GONE);
    }

    @Test
    void createFromStagedRollsBackMovedFilesWhenDbSaveFails() {
        UUID detId = UUID.randomUUID();
        StagedDetectionEntity staged = new StagedDetectionEntity(
                detId, "st_orig.jpg", "st_ann.jpg", "[]",
                SeverityLevel.LOW, 10.0, 1, 0.7,
                "best.pt", 0.25, 120.0, 640, 480,
                null, null,
                OffsetDateTime.now(ZoneOffset.UTC).plusHours(2),
                OffsetDateTime.now(ZoneOffset.UTC)
        );
        when(stagedRepository.findById(detId)).thenReturn(Optional.of(staged));
        when(reportRepository.nextReportCodeSequence()).thenReturn(1L);
        when(reportRepository.saveAndFlush(any())).thenThrow(new RuntimeException("DB write failed"));

        CreateReportRequest req = new CreateReportRequest(detId, "t", null, null, null, null, null, null);
        assertThatThrownBy(() -> reportService.createFromStaged(req))
                .isInstanceOf(RuntimeException.class)
                .hasMessage("DB write failed");

        // Verify rollback moved both files back to staging
        verify(storageService).move(any(), org.mockito.ArgumentMatchers.endsWith("_orig.jpg"),
                org.mockito.ArgumentMatchers.eq(StorageService.BUCKET_STAGING), org.mockito.ArgumentMatchers.eq("st_orig.jpg"));
        verify(storageService).move(any(), org.mockito.ArgumentMatchers.endsWith("_ann.jpg"),
                org.mockito.ArgumentMatchers.eq(StorageService.BUCKET_STAGING), org.mockito.ArgumentMatchers.eq("st_ann.jpg"));
    }
}
