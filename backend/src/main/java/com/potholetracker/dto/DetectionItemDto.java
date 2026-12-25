package com.potholetracker.dto;

public record DetectionItemDto(
        Long id,
        String className,
        double confidence,
        double x1,
        double y1,
        double x2,
        double y2,
        double areaRatio
) {}
