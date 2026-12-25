package com.potholetracker.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

public record MlHealthResponse(
        String status,
        @JsonProperty("model_loaded") boolean modelLoaded,
        @JsonProperty("model_name") String modelName,
        @JsonProperty("class_names") List<String> classNames
) {}
