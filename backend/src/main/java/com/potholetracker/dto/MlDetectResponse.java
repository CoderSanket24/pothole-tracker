package com.potholetracker.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

public record MlDetectResponse(
        @JsonProperty("pothole_count") int potholeCount,
        String severity,
        @JsonProperty("severity_score") double severityScore,
        @JsonProperty("max_confidence") double maxConfidence,
        List<MlBox> boxes,
        @JsonProperty("model_name") String modelName,
        @JsonProperty("conf_threshold") double confThreshold,
        @JsonProperty("inference_ms") double inferenceMs,
        @JsonProperty("image_width") int imageWidth,
        @JsonProperty("image_height") int imageHeight,
        @JsonProperty("exif_gps") MlExifGps exifGps,
        @JsonProperty("original_rotated") boolean originalRotated,
        @JsonProperty("original_image_b64") String originalImageB64,
        @JsonProperty("annotated_image_b64") String annotatedImageB64,
        @JsonProperty("image_media_type") String imageMediaType
) {
    public record MlBox(
            @JsonProperty("class_name") String className,
            double confidence,
            double x1,
            double y1,
            double x2,
            double y2,
            @JsonProperty("area_ratio") double areaRatio
    ) {}

    public record MlExifGps(double latitude, double longitude) {}
}
