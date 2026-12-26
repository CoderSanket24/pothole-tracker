package com.potholetracker.controller;

import com.potholetracker.dto.CreateReportRequest;
import com.potholetracker.dto.NearbyReportDto;
import com.potholetracker.dto.PagedResponse;
import com.potholetracker.dto.ReportDetailResponse;
import com.potholetracker.dto.ReportSummaryResponse;
import com.potholetracker.dto.UpdateReportStatusRequest;
import com.potholetracker.dto.UpvoteResponse;
import com.potholetracker.entity.ReportStatus;
import com.potholetracker.entity.SeverityLevel;
import com.potholetracker.service.ReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/reports")
@Tag(name = "Reports", description = "Submit, search, inspect, confirm, and export pothole reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Promote a staged detection preview into a submitted pothole report")
    public ReportDetailResponse create(@Valid @RequestBody CreateReportRequest request) {
        return reportService.createFromStaged(request);
    }

    @GetMapping
    @Operation(summary = "List pothole reports with filters, sorting, and pagination")
    public PagedResponse<ReportSummaryResponse> list(
            @RequestParam(required = false) ReportStatus status,
            @RequestParam(required = false) SeverityLevel severity,
            @RequestParam(required = false) String area,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @RequestParam(required = false, defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return reportService.listReports(status, severity, area, search, dateFrom, dateTo, sort, page, size);
    }

    @GetMapping("/nearby")
    @Operation(summary = "Find active reports within a radius in meters for duplicate warnings")
    public List<NearbyReportDto> nearby(
            @RequestParam double lat,
            @RequestParam double lon,
            @RequestParam(defaultValue = "25") double radiusM
    ) {
        return reportService.findNearby(lat, lon, radiusM);
    }

    @GetMapping(value = "/export", produces = "text/csv")
    @Operation(summary = "Export filtered reports as CSV")
    public ResponseEntity<byte[]> exportCsv(
            @RequestParam(required = false) ReportStatus status,
            @RequestParam(required = false) SeverityLevel severity,
            @RequestParam(required = false) String area,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
            @RequestParam(required = false, defaultValue = "newest") String sort
    ) {
        List<ReportSummaryResponse> reports = reportService.listForExport(status, severity, area, search, dateFrom, dateTo, sort);
        byte[] csvBytes = reportService.formatCsv(reports).getBytes(StandardCharsets.UTF_8);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"pothole-reports.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csvBytes);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Fetch report details including detections and status history")
    public ReportDetailResponse getById(@PathVariable UUID id) {
        return reportService.getReportById(id);
    }

    @PostMapping("/{id}/upvote")
    @Operation(summary = "Atomically confirm a pothole report ('Still there')")
    public UpvoteResponse upvote(
            @PathVariable UUID id,
            @RequestHeader(value = "X-Client-Id", required = false) String clientId,
            @RequestHeader(value = "User-Agent", required = false) String userAgent,
            HttpServletRequest request
    ) {
        String identifier = (clientId != null && !clientId.isBlank())
                ? "cid:" + clientId.trim()
                : "ipua:" + request.getRemoteAddr() + "|" + (userAgent != null ? userAgent : "");
        return reportService.upvote(id, identifier);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Transition report status (ADMIN only, enforces server-side state machine)")
    public ReportDetailResponse updateStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateReportStatusRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID adminUserId = UUID.fromString(jwt.getSubject());
        return reportService.updateStatus(id, request, adminUserId);
    }

    @PostMapping(value = "/{id}/repair-photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    @SecurityRequirement(name = "bearerAuth")
    @Operation(summary = "Upload an after-repair photo for a report (ADMIN only)")
    public ReportDetailResponse uploadRepairPhoto(
            @PathVariable UUID id,
            @RequestPart("file") MultipartFile file
    ) {
        return reportService.uploadRepairPhoto(id, file);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @SecurityRequirement(name = "bearerAuth")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Delete a report and its stored images (ADMIN only)")
    public void delete(@PathVariable UUID id) {
        reportService.deleteReport(id);
    }
}
