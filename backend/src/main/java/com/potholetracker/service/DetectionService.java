package com.potholetracker.service;

import com.potholetracker.client.MlServiceClient;
import com.potholetracker.config.AppProperties;
import com.potholetracker.dto.BoundingBoxDto;
import com.potholetracker.dto.CoordinatesDto;
import com.potholetracker.dto.DetectionPreviewResponse;
import com.potholetracker.dto.MlDetectResponse;
import com.potholetracker.entity.SeverityLevel;
import com.potholetracker.entity.StagedDetectionEntity;
import com.potholetracker.exception.ApiException;
import com.potholetracker.repository.StagedDetectionRepository;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.databind.ObjectMapper;

@Service
public class DetectionService {

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/jpg", "image/png", "image/webp"
    );

    private final MlServiceClient mlServiceClient;
    private final StorageService storageService;
    private final StagedDetectionRepository stagedRepository;
    private final ObjectMapper objectMapper;
    private final AppProperties.Storage storageProps;

    public DetectionService(
            MlServiceClient mlServiceClient,
            StorageService storageService,
            StagedDetectionRepository stagedRepository,
            ObjectMapper objectMapper,
            AppProperties properties
    ) {
        this.mlServiceClient = mlServiceClient;
        this.storageService = storageService;
        this.stagedRepository = stagedRepository;
        this.objectMapper = objectMapper;
        this.storageProps = properties.storage();
    }

    @Transactional
    public DetectionPreviewResponse detectAndStage(MultipartFile file, Double conf) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Empty File", "Please upload a non-empty road image.");
        }
        if (file.getSize() > storageProps.maxUploadBytes()) {
            throw new ApiException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "File Too Large",
                    "Image exceeds maximum size of %d MB.".formatted(storageProps.maxUploadMb())
            );
        }
        if (conf != null && (conf < 0.05 || conf > 0.95)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid Confidence Threshold",
                    "Confidence threshold must be between 0.05 and 0.95."
            );
        }

        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()
                && !ALLOWED_CONTENT_TYPES.contains(contentType.toLowerCase(Locale.ROOT))) {
            throw new ApiException(
                    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Unsupported Media Type",
                    "Allowed image types are JPEG, PNG, and WEBP."
            );
        }

        byte[] rawBytes;
        try {
            rawBytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Unreadable File", "Failed to read uploaded image.", ex);
        }

        MlDetectResponse mlResult = mlServiceClient.detect(rawBytes, file.getOriginalFilename(), contentType, conf);

        UUID detectionId = UUID.randomUUID();
        String origKey = detectionId + "_orig.jpg";
        String annKey = detectionId + "_ann.jpg";

        byte[] origBytes = decodeImage(mlResult.originalImageB64(), "original");
        byte[] annBytes = decodeImage(mlResult.annotatedImageB64(), "annotated");

        storageService.save(StorageService.BUCKET_STAGING, origKey, origBytes);
        storageService.save(StorageService.BUCKET_STAGING, annKey, annBytes);

        List<BoundingBoxDto> boxes = mlResult.boxes().stream()
                .map(b -> new BoundingBoxDto(
                        b.className(), b.confidence(), b.x1(), b.y1(), b.x2(), b.y2(), b.areaRatio()))
                .toList();

        String boxesJson = objectMapper.writeValueAsString(boxes);
        SeverityLevel severity = SeverityLevel.valueOf(mlResult.severity().toUpperCase(Locale.ROOT));
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        OffsetDateTime expiresAt = now.plusHours(storageProps.stagingRetentionHours());

        Double exifLat = mlResult.exifGps() != null ? mlResult.exifGps().latitude() : null;
        Double exifLon = mlResult.exifGps() != null ? mlResult.exifGps().longitude() : null;

        StagedDetectionEntity entity = new StagedDetectionEntity(
                detectionId,
                origKey,
                annKey,
                boxesJson,
                severity,
                mlResult.severityScore(),
                mlResult.potholeCount(),
                mlResult.maxConfidence(),
                mlResult.modelName(),
                mlResult.confThreshold(),
                mlResult.inferenceMs(),
                mlResult.imageWidth(),
                mlResult.imageHeight(),
                exifLat,
                exifLon,
                expiresAt,
                now
        );
        try {
            stagedRepository.save(entity);
        } catch (RuntimeException ex) {
            storageService.deleteQuietly(StorageService.BUCKET_STAGING, origKey);
            storageService.deleteQuietly(StorageService.BUCKET_STAGING, annKey);
            throw ex;
        }

        CoordinatesDto exifCoords = (exifLat != null && exifLon != null)
                ? new CoordinatesDto(exifLat, exifLon)
                : null;

        return new DetectionPreviewResponse(
                detectionId,
                mlResult.potholeCount(),
                severity,
                mlResult.severityScore(),
                mlResult.maxConfidence(),
                boxes,
                mlResult.modelName(),
                mlResult.confThreshold(),
                mlResult.inferenceMs(),
                mlResult.imageWidth(),
                mlResult.imageHeight(),
                exifCoords,
                mlResult.originalRotated(),
                storageService.buildPublicUrl(StorageService.BUCKET_STAGING, origKey),
                storageService.buildPublicUrl(StorageService.BUCKET_STAGING, annKey),
                expiresAt
        );
    }

    private byte[] decodeImage(String b64, String label) {
        if (b64 == null || b64.isBlank()) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Invalid ML Response",
                    "Missing %s image data from detection service.".formatted(label)
            );
        }
        try {
            return Base64.getDecoder().decode(b64);
        } catch (IllegalArgumentException ex) {
            throw new ApiException(
                    HttpStatus.BAD_GATEWAY,
                    "Invalid ML Response",
                    "Corrupt %s image data returned by detection service.".formatted(label),
                    ex
            );
        }
    }
}
