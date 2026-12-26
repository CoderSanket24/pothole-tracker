package com.potholetracker.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "reports")
public class ReportEntity {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(length = 160)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 255)
    private String landmark;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private SeverityLevel severity;

    @Column(name = "severity_score", nullable = false)
    private double severityScore;

    @Column(name = "pothole_count", nullable = false)
    private int potholeCount;

    @Column(name = "max_confidence", nullable = false)
    private double maxConfidence;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private ReportStatus status;

    private Double latitude;
    private Double longitude;

    @Column(columnDefinition = "TEXT")
    private String address;

    @Column(name = "area_name", length = 120)
    private String areaName;

    @Column(name = "original_image_key", nullable = false, length = 255)
    private String originalImageKey;

    @Column(name = "annotated_image_key", nullable = false, length = 255)
    private String annotatedImageKey;

    @Column(name = "repaired_image_key", length = 255)
    private String repairedImageKey;

    @Column(name = "model_name", nullable = false, length = 120)
    private String modelName;

    @Column(name = "conf_threshold", nullable = false)
    private double confThreshold;

    @Column(name = "inference_ms", nullable = false)
    private double inferenceMs;

    @Column(nullable = false)
    private int upvotes;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @Column(name = "resolved_at")
    private OffsetDateTime resolvedAt;

    @OneToMany(mappedBy = "report", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("confidence DESC")
    private List<DetectionEntity> detections = new ArrayList<>();

    @OneToMany(mappedBy = "report", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("changedAt ASC")
    private List<ReportStatusHistoryEntity> statusHistory = new ArrayList<>();

    protected ReportEntity() {}

    public ReportEntity(
            UUID id,
            String code,
            String title,
            String description,
            String landmark,
            SeverityLevel severity,
            double severityScore,
            int potholeCount,
            double maxConfidence,
            ReportStatus status,
            Double latitude,
            Double longitude,
            String address,
            String areaName,
            String originalImageKey,
            String annotatedImageKey,
            String modelName,
            double confThreshold,
            double inferenceMs,
            OffsetDateTime createdAt
    ) {
        this.id = id;
        this.code = code;
        this.title = title;
        this.description = description;
        this.landmark = landmark;
        this.severity = severity;
        this.severityScore = severityScore;
        this.potholeCount = potholeCount;
        this.maxConfidence = maxConfidence;
        this.status = status;
        this.latitude = latitude;
        this.longitude = longitude;
        this.address = address;
        this.areaName = areaName;
        this.originalImageKey = originalImageKey;
        this.annotatedImageKey = annotatedImageKey;
        this.modelName = modelName;
        this.confThreshold = confThreshold;
        this.inferenceMs = inferenceMs;
        this.upvotes = 0;
        this.createdAt = createdAt;
        this.updatedAt = createdAt;
    }

    public void addDetection(DetectionEntity detection) {
        detections.add(detection);
        detection.setReport(this);
    }

    public void addStatusHistory(ReportStatusHistoryEntity history) {
        statusHistory.add(history);
        history.setReport(this);
    }

    public void transitionTo(ReportStatus nextStatus, OffsetDateTime now) {
        this.status = nextStatus;
        this.updatedAt = now;
        if (nextStatus == ReportStatus.RESOLVED) {
            this.resolvedAt = now;
        }
    }

    public void updateRepairedImageKey(String repairedImageKey, OffsetDateTime now) {
        this.repairedImageKey = repairedImageKey;
        this.updatedAt = now;
    }

    public UUID getId() { return id; }
    public String getCode() { return code; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getLandmark() { return landmark; }
    public SeverityLevel getSeverity() { return severity; }
    public double getSeverityScore() { return severityScore; }
    public int getPotholeCount() { return potholeCount; }
    public double getMaxConfidence() { return maxConfidence; }
    public ReportStatus getStatus() { return status; }
    public Double getLatitude() { return latitude; }
    public Double getLongitude() { return longitude; }
    public String getAddress() { return address; }
    public String getAreaName() { return areaName; }
    public String getOriginalImageKey() { return originalImageKey; }
    public String getAnnotatedImageKey() { return annotatedImageKey; }
    public String getRepairedImageKey() { return repairedImageKey; }
    public String getModelName() { return modelName; }
    public double getConfThreshold() { return confThreshold; }
    public double getInferenceMs() { return inferenceMs; }
    public int getUpvotes() { return upvotes; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public OffsetDateTime getResolvedAt() { return resolvedAt; }
    public List<DetectionEntity> getDetections() { return detections; }
    public List<ReportStatusHistoryEntity> getStatusHistory() { return statusHistory; }
}
