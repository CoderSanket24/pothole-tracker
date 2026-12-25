package com.potholetracker.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "staged_detections")
public class StagedDetectionEntity {

    @Id
    private UUID id;

    @Column(name = "original_image_key", nullable = false, length = 255)
    private String originalImageKey;

    @Column(name = "annotated_image_key", nullable = false, length = 255)
    private String annotatedImageKey;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "detections_json", nullable = false, columnDefinition = "jsonb")
    private String detectionsJson;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private SeverityLevel severity;

    @Column(name = "severity_score", nullable = false)
    private double severityScore;

    @Column(name = "pothole_count", nullable = false)
    private int potholeCount;

    @Column(name = "max_confidence", nullable = false)
    private double maxConfidence;

    @Column(name = "model_name", nullable = false, length = 120)
    private String modelName;

    @Column(name = "conf_threshold", nullable = false)
    private double confThreshold;

    @Column(name = "inference_ms", nullable = false)
    private double inferenceMs;

    @Column(name = "image_width", nullable = false)
    private int imageWidth;

    @Column(name = "image_height", nullable = false)
    private int imageHeight;

    @Column(name = "exif_latitude")
    private Double exifLatitude;

    @Column(name = "exif_longitude")
    private Double exifLongitude;

    @Column(name = "expires_at", nullable = false)
    private OffsetDateTime expiresAt;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    protected StagedDetectionEntity() {}

    public StagedDetectionEntity(
            UUID id,
            String originalImageKey,
            String annotatedImageKey,
            String detectionsJson,
            SeverityLevel severity,
            double severityScore,
            int potholeCount,
            double maxConfidence,
            String modelName,
            double confThreshold,
            double inferenceMs,
            int imageWidth,
            int imageHeight,
            Double exifLatitude,
            Double exifLongitude,
            OffsetDateTime expiresAt,
            OffsetDateTime createdAt
    ) {
        this.id = id;
        this.originalImageKey = originalImageKey;
        this.annotatedImageKey = annotatedImageKey;
        this.detectionsJson = detectionsJson;
        this.severity = severity;
        this.severityScore = severityScore;
        this.potholeCount = potholeCount;
        this.maxConfidence = maxConfidence;
        this.modelName = modelName;
        this.confThreshold = confThreshold;
        this.inferenceMs = inferenceMs;
        this.imageWidth = imageWidth;
        this.imageHeight = imageHeight;
        this.exifLatitude = exifLatitude;
        this.exifLongitude = exifLongitude;
        this.expiresAt = expiresAt;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public String getOriginalImageKey() { return originalImageKey; }
    public String getAnnotatedImageKey() { return annotatedImageKey; }
    public String getDetectionsJson() { return detectionsJson; }
    public SeverityLevel getSeverity() { return severity; }
    public double getSeverityScore() { return severityScore; }
    public int getPotholeCount() { return potholeCount; }
    public double getMaxConfidence() { return maxConfidence; }
    public String getModelName() { return modelName; }
    public double getConfThreshold() { return confThreshold; }
    public double getInferenceMs() { return inferenceMs; }
    public int getImageWidth() { return imageWidth; }
    public int getImageHeight() { return imageHeight; }
    public Double getExifLatitude() { return exifLatitude; }
    public Double getExifLongitude() { return exifLongitude; }
    public OffsetDateTime getExpiresAt() { return expiresAt; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}
