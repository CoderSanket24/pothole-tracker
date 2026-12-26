package com.potholetracker.service;

import com.potholetracker.config.AppProperties;
import com.potholetracker.dto.BoundingBoxDto;
import com.potholetracker.dto.CreateReportRequest;
import com.potholetracker.dto.DetectionItemDto;
import com.potholetracker.dto.NearbyReportDto;
import com.potholetracker.dto.PagedResponse;
import com.potholetracker.dto.ReportDetailResponse;
import com.potholetracker.dto.ReportSummaryResponse;
import com.potholetracker.dto.StatusHistoryItemDto;
import com.potholetracker.dto.UpdateReportStatusRequest;
import com.potholetracker.dto.UpvoteResponse;
import java.io.IOException;
import org.springframework.web.multipart.MultipartFile;
import com.potholetracker.entity.DetectionEntity;
import com.potholetracker.entity.ReportEntity;
import com.potholetracker.entity.ReportStatus;
import com.potholetracker.entity.ReportStatusHistoryEntity;
import com.potholetracker.entity.SeverityLevel;
import com.potholetracker.entity.StagedDetectionEntity;
import com.potholetracker.exception.ApiException;
import com.potholetracker.repository.ReportRepository;
import com.potholetracker.repository.ReportStatusHistoryRepository;
import com.potholetracker.repository.StagedDetectionRepository;
import jakarta.persistence.criteria.Predicate;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.Year;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Service
public class ReportService {

    private static final double METERS_PER_DEGREE_LAT = 111_320.0;

    private final ReportRepository reportRepository;
    private final ReportStatusHistoryRepository historyRepository;
    private final StagedDetectionRepository stagedRepository;
    private final StorageService storageService;
    private final ReportStateMachine stateMachine;
    private final AppProperties.Storage storageProps;
    private final ObjectMapper objectMapper;

    public ReportService(
            ReportRepository reportRepository,
            ReportStatusHistoryRepository historyRepository,
            StagedDetectionRepository stagedRepository,
            StorageService storageService,
            ReportStateMachine stateMachine,
            AppProperties properties,
            ObjectMapper objectMapper
    ) {
        this.reportRepository = reportRepository;
        this.historyRepository = historyRepository;
        this.stagedRepository = stagedRepository;
        this.storageService = storageService;
        this.stateMachine = stateMachine;
        this.storageProps = properties.storage();
        this.objectMapper = objectMapper;
    }

    @Transactional
    public ReportDetailResponse createFromStaged(CreateReportRequest request) {
        boolean hasLat = request.latitude() != null;
        boolean hasLon = request.longitude() != null;
        if (hasLat != hasLon) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Incomplete Coordinates",
                    "Both latitude and longitude must be provided together."
            );
        }

        StagedDetectionEntity staged = stagedRepository.findById(request.detectionId())
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Detection Preview Not Found",
                        "Staged detection was not found or has already been submitted."
                ));

        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        if (staged.getExpiresAt().isBefore(now)) {
            throw new ApiException(
                    HttpStatus.GONE,
                    "Detection Preview Expired",
                    "This detection preview has expired. Please upload the photo again."
            );
        }

        UUID reportId = UUID.randomUUID();
        long seq = reportRepository.nextReportCodeSequence();
        String code = String.format(Locale.ROOT, "PH-%d-%04d", Year.now(ZoneOffset.UTC).getValue(), seq);

        String targetOrigKey = reportId + "_orig.jpg";
        String targetAnnKey = reportId + "_ann.jpg";

        Double lat = hasLat ? request.latitude() : staged.getExifLatitude();
        Double lon = hasLon ? request.longitude() : staged.getExifLongitude();

        ReportEntity report = new ReportEntity(
                reportId,
                code,
                cleanNullable(request.title()),
                cleanNullable(request.description()),
                cleanNullable(request.landmark()),
                staged.getSeverity(),
                staged.getSeverityScore(),
                staged.getPotholeCount(),
                staged.getMaxConfidence(),
                ReportStatus.OPEN,
                lat,
                lon,
                cleanNullable(request.address()),
                cleanNullable(request.areaName()),
                targetOrigKey,
                targetAnnKey,
                staged.getModelName(),
                staged.getConfThreshold(),
                staged.getInferenceMs(),
                now
        );

        List<BoundingBoxDto> boxes = objectMapper.readValue(
                staged.getDetectionsJson(),
                new TypeReference<List<BoundingBoxDto>>() {}
        );
        for (BoundingBoxDto box : boxes) {
            report.addDetection(new DetectionEntity(
                    box.className(), box.confidence(), box.x1(), box.y1(), box.x2(), box.y2(), box.areaRatio()
            ));
        }

        report.addStatusHistory(new ReportStatusHistoryEntity(
                null,
                ReportStatus.OPEN,
                "Report submitted by user.",
                null,
                now
        ));

        storageService.move(StorageService.BUCKET_STAGING, staged.getOriginalImageKey(), StorageService.BUCKET_REPORTS, targetOrigKey);
        storageService.move(StorageService.BUCKET_STAGING, staged.getAnnotatedImageKey(), StorageService.BUCKET_REPORTS, targetAnnKey);

        try {
            ReportEntity saved = reportRepository.saveAndFlush(report);
            stagedRepository.delete(staged);
            return toDetailResponse(saved, saved.getStatusHistory());
        } catch (RuntimeException ex) {
            // Best-effort rollback of moved files if DB transaction fails.
            storageService.move(StorageService.BUCKET_REPORTS, targetOrigKey, StorageService.BUCKET_STAGING, staged.getOriginalImageKey());
            storageService.move(StorageService.BUCKET_REPORTS, targetAnnKey, StorageService.BUCKET_STAGING, staged.getAnnotatedImageKey());
            throw ex;
        }
    }

    @Transactional(readOnly = true)
    public PagedResponse<ReportSummaryResponse> listReports(
            ReportStatus status,
            SeverityLevel severity,
            String area,
            String search,
            LocalDate dateFrom,
            LocalDate dateTo,
            String sortParam,
            int page,
            int size
    ) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        Sort sort = resolveSort(sortParam);
        Pageable pageable = PageRequest.of(safePage, safeSize, sort);

        Specification<ReportEntity> spec = buildSpecification(status, severity, area, search, dateFrom, dateTo);
        Page<ReportEntity> result = reportRepository.findAll(spec, pageable);

        List<ReportSummaryResponse> items = result.getContent().stream()
                .map(this::toSummaryResponse)
                .toList();

        return new PagedResponse<>(items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public List<ReportSummaryResponse> listForExport(
            ReportStatus status,
            SeverityLevel severity,
            String area,
            String search,
            LocalDate dateFrom,
            LocalDate dateTo,
            String sortParam
    ) {
        Sort sort = resolveSort(sortParam);
        Specification<ReportEntity> spec = buildSpecification(status, severity, area, search, dateFrom, dateTo);
        return reportRepository.findAll(spec, sort).stream()
                .limit(10_000)
                .map(this::toSummaryResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ReportDetailResponse getReportById(UUID id) {
        ReportEntity report = reportRepository.findByIdWithDetections(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report Not Found", "Report does not exist."));
        List<ReportStatusHistoryEntity> history = historyRepository.findByReportIdOrderByChangedAtAsc(id);
        return toDetailResponse(report, history);
    }

    @Transactional(readOnly = true)
    public List<NearbyReportDto> findNearby(double lat, double lon, double radiusMeters) {
        if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Coordinates", "Coordinates out of valid range.");
        }
        double safeRadius = Math.max(5.0, Math.min(5_000.0, radiusMeters));
        double latDelta = safeRadius / METERS_PER_DEGREE_LAT;
        double cosLat = Math.max(0.01, Math.cos(Math.toRadians(lat)));
        double lonDelta = safeRadius / (METERS_PER_DEGREE_LAT * cosLat);

        return reportRepository.findNearbyActiveRaw(lat, lon, latDelta, lonDelta, safeRadius).stream()
                .map(row -> new NearbyReportDto(
                        (UUID) row[0],
                        (String) row[1],
                        (String) row[2],
                        (String) row[3],
                        SeverityLevel.valueOf((String) row[4]),
                        ReportStatus.valueOf((String) row[5]),
                        ((Number) row[6]).doubleValue(),
                        ((Number) row[7]).doubleValue(),
                        Math.round(((Number) row[10]).doubleValue() * 10.0) / 10.0,
                        storageService.buildPublicUrl(StorageService.BUCKET_REPORTS, (String) row[8]),
                        toOffsetDateTime(row[9])
                ))
                .toList();
    }

    @Transactional
    public UpvoteResponse upvote(UUID reportId, String rawClientIdentifier) {
        if (!reportRepository.existsById(reportId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Report Not Found", "Report does not exist.");
        }
        String clientToken = sha256Hex(rawClientIdentifier);
        int inserted = reportRepository.insertUpvoteIfAbsent(reportId, clientToken);
        if (inserted > 0) {
            reportRepository.incrementUpvotes(reportId);
        }
        int total = reportRepository.findUpvoteCount(reportId).orElse(0);
        return new UpvoteResponse(reportId, total, inserted > 0);
    }

    @Transactional
    public ReportDetailResponse updateStatus(UUID reportId, UpdateReportStatusRequest request, UUID adminUserId) {
        ReportEntity report = reportRepository.findByIdWithDetections(reportId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report Not Found", "Report does not exist."));

        ReportStatus previousStatus = report.getStatus();
        stateMachine.validateTransition(previousStatus, request.status());

        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        report.transitionTo(request.status(), now);
        report.addStatusHistory(new ReportStatusHistoryEntity(
                previousStatus,
                request.status(),
                cleanNullable(request.note()),
                adminUserId,
                now
        ));
        reportRepository.saveAndFlush(report);
        List<ReportStatusHistoryEntity> history = historyRepository.findByReportIdOrderByChangedAtAsc(reportId);
        return toDetailResponse(report, history);
    }

    @Transactional
    public ReportDetailResponse uploadRepairPhoto(UUID reportId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Empty File", "Please upload a non-empty repair photo.");
        }
        if (file.getSize() > storageProps.maxUploadBytes()) {
            throw new ApiException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "File Too Large",
                    "Image exceeds maximum size of %d MB.".formatted(storageProps.maxUploadMb())
            );
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unreadable File", "Failed to read uploaded image.", ex);
        }

        String ext = detectImageExtension(bytes);
        if (ext == null) {
            throw new ApiException(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Unsupported Media Type",
                    "Repair photo must be a valid JPEG, PNG, or WEBP image."
            );
        }

        ReportEntity report = reportRepository.findByIdWithDetections(reportId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report Not Found", "Report does not exist."));

        String previousKey = report.getRepairedImageKey();
        String newKey = reportId + "_repaired_" + UUID.randomUUID().toString().substring(0, 8) + "." + ext;
        storageService.save(StorageService.BUCKET_REPORTS, newKey, bytes);

        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        report.updateRepairedImageKey(newKey, now);
        try {
            reportRepository.saveAndFlush(report);
        } catch (RuntimeException ex) {
            storageService.deleteQuietly(StorageService.BUCKET_REPORTS, newKey);
            throw ex;
        }
        if (previousKey != null && !previousKey.equals(newKey)) {
            storageService.deleteQuietly(StorageService.BUCKET_REPORTS, previousKey);
        }

        List<ReportStatusHistoryEntity> history = historyRepository.findByReportIdOrderByChangedAtAsc(reportId);
        return toDetailResponse(report, history);
    }

    @Transactional
    public void deleteReport(UUID reportId) {
        ReportEntity report = reportRepository.findById(reportId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Report Not Found", "Report does not exist."));

        String origKey = report.getOriginalImageKey();
        String annKey = report.getAnnotatedImageKey();
        String repairedKey = report.getRepairedImageKey();

        reportRepository.delete(report);
        reportRepository.flush();

        storageService.deleteQuietly(StorageService.BUCKET_REPORTS, origKey);
        storageService.deleteQuietly(StorageService.BUCKET_REPORTS, annKey);
        storageService.deleteQuietly(StorageService.BUCKET_REPORTS, repairedKey);
    }

    private String detectImageExtension(byte[] data) {
        if (data.length >= 3
                && (data[0] & 0xFF) == 0xFF
                && (data[1] & 0xFF) == 0xD8
                && (data[2] & 0xFF) == 0xFF) {
            return "jpg";
        }
        if (data.length >= 8
                && (data[0] & 0xFF) == 0x89
                && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47
                && data[4] == 0x0D && data[5] == 0x0A && data[6] == 0x1A && data[7] == 0x0A) {
            return "png";
        }
        if (data.length >= 12
                && data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P') {
            return "webp";
        }
        return null;
    }

    public String formatCsv(List<ReportSummaryResponse> reports) {
        StringBuilder sb = new StringBuilder();
        sb.append("code,status,severity,severity_score,pothole_count,max_confidence,area_name,landmark,latitude,longitude,upvotes,model_name,created_at,resolved_at\n");
        for (ReportSummaryResponse r : reports) {
            sb.append(csvCell(r.code())).append(',')
              .append(csvCell(r.status() != null ? r.status().name() : "")).append(',')
              .append(csvCell(r.severity() != null ? r.severity().name() : "")).append(',')
              .append(r.severityScore()).append(',')
              .append(r.potholeCount()).append(',')
              .append(r.maxConfidence()).append(',')
              .append(csvCell(r.areaName())).append(',')
              .append(csvCell(r.landmark())).append(',')
              .append(r.latitude() != null ? r.latitude() : "").append(',')
              .append(r.longitude() != null ? r.longitude() : "").append(',')
              .append(r.upvotes()).append(',')
              .append(csvCell(r.modelName())).append(',')
              .append(csvCell(r.createdAt() != null ? r.createdAt().toString() : "")).append(',')
              .append(csvCell(r.resolvedAt() != null ? r.resolvedAt().toString() : ""))
              .append('\n');
        }
        return sb.toString();
    }

    private Specification<ReportEntity> buildSpecification(
            ReportStatus status,
            SeverityLevel severity,
            String area,
            String search,
            LocalDate dateFrom,
            LocalDate dateTo
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (severity != null) {
                predicates.add(cb.equal(root.get("severity"), severity));
            }
            if (area != null && !area.isBlank()) {
                predicates.add(cb.like(cb.lower(root.get("areaName")), "%" + area.trim().toLowerCase(Locale.ROOT) + "%"));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("code")), pattern),
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(root.get("landmark")), pattern),
                        cb.like(cb.lower(root.get("address")), pattern),
                        cb.like(cb.lower(root.get("areaName")), pattern),
                        cb.like(cb.lower(root.get("description")), pattern)
                ));
            }
            if (dateFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), dateFrom.atStartOfDay().atOffset(ZoneOffset.UTC)));
            }
            if (dateTo != null) {
                predicates.add(cb.lessThan(root.get("createdAt"), dateTo.plusDays(1).atStartOfDay().atOffset(ZoneOffset.UTC)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private Sort resolveSort(String sortParam) {
        if (sortParam == null || sortParam.isBlank()) {
            return Sort.by(Sort.Direction.DESC, "createdAt");
        }
        return switch (sortParam.trim().toLowerCase(Locale.ROOT)) {
            case "oldest" -> Sort.by(Sort.Direction.ASC, "createdAt");
            case "severity" -> Sort.by(Sort.Direction.DESC, "severityScore").and(Sort.by(Sort.Direction.DESC, "createdAt"));
            case "upvotes" -> Sort.by(Sort.Direction.DESC, "upvotes").and(Sort.by(Sort.Direction.DESC, "createdAt"));
            case "potholes" -> Sort.by(Sort.Direction.DESC, "potholeCount").and(Sort.by(Sort.Direction.DESC, "createdAt"));
            default -> Sort.by(Sort.Direction.DESC, "createdAt");
        };
    }

    private ReportSummaryResponse toSummaryResponse(ReportEntity r) {
        return new ReportSummaryResponse(
                r.getId(),
                r.getCode(),
                r.getTitle(),
                r.getLandmark(),
                r.getSeverity(),
                r.getSeverityScore(),
                r.getPotholeCount(),
                r.getMaxConfidence(),
                r.getStatus(),
                r.getLatitude(),
                r.getLongitude(),
                r.getAddress(),
                r.getAreaName(),
                storageService.buildPublicUrl(StorageService.BUCKET_REPORTS, r.getOriginalImageKey()),
                storageService.buildPublicUrl(StorageService.BUCKET_REPORTS, r.getAnnotatedImageKey()),
                r.getModelName(),
                r.getUpvotes(),
                r.getCreatedAt(),
                r.getUpdatedAt(),
                r.getResolvedAt()
        );
    }

    private ReportDetailResponse toDetailResponse(ReportEntity r, List<ReportStatusHistoryEntity> history) {
        List<DetectionItemDto> detections = r.getDetections().stream()
                .map(d -> new DetectionItemDto(
                        d.getId(), d.getClassName(), d.getConfidence(), d.getX1(), d.getY1(), d.getX2(), d.getY2(), d.getAreaRatio()
                ))
                .toList();

        List<StatusHistoryItemDto> historyDtos = history.stream()
                .map(h -> new StatusHistoryItemDto(
                        h.getId(), h.getFromStatus(), h.getToStatus(), h.getNote(), h.getUpdatedBy(), h.getChangedAt()
                ))
                .toList();

        String repairedUrl = r.getRepairedImageKey() != null
                ? storageService.buildPublicUrl(StorageService.BUCKET_REPORTS, r.getRepairedImageKey())
                : null;

        return new ReportDetailResponse(
                r.getId(),
                r.getCode(),
                r.getTitle(),
                r.getDescription(),
                r.getLandmark(),
                r.getSeverity(),
                r.getSeverityScore(),
                r.getPotholeCount(),
                r.getMaxConfidence(),
                r.getStatus(),
                r.getLatitude(),
                r.getLongitude(),
                r.getAddress(),
                r.getAreaName(),
                storageService.buildPublicUrl(StorageService.BUCKET_REPORTS, r.getOriginalImageKey()),
                storageService.buildPublicUrl(StorageService.BUCKET_REPORTS, r.getAnnotatedImageKey()),
                repairedUrl,
                r.getModelName(),
                r.getConfThreshold(),
                r.getInferenceMs(),
                r.getUpvotes(),
                r.getCreatedAt(),
                r.getUpdatedAt(),
                r.getResolvedAt(),
                detections,
                historyDtos
        );
    }

    private String cleanNullable(String raw) {
        return (raw == null || raw.isBlank()) ? null : raw.trim();
    }

    private OffsetDateTime toOffsetDateTime(Object value) {
        if (value instanceof OffsetDateTime odt) return odt;
        if (value instanceof Instant inst) return inst.atOffset(ZoneOffset.UTC);
        if (value instanceof Timestamp ts) return ts.toInstant().atOffset(ZoneOffset.UTC);
        return OffsetDateTime.now(ZoneOffset.UTC);
    }

    private String csvCell(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw;
        if (!value.isEmpty() && "=+-@\t\r".indexOf(value.charAt(0)) >= 0) {
            value = "'" + value;
        }
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    private String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
