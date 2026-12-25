package com.potholetracker.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "detections")
public class DetectionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "report_id", nullable = false)
    private ReportEntity report;

    @Column(name = "class_name", nullable = false, length = 64)
    private String className;

    @Column(nullable = false)
    private double confidence;

    @Column(nullable = false)
    private double x1;

    @Column(nullable = false)
    private double y1;

    @Column(nullable = false)
    private double x2;

    @Column(nullable = false)
    private double y2;

    @Column(name = "area_ratio", nullable = false)
    private double areaRatio;

    protected DetectionEntity() {}

    public DetectionEntity(
            String className,
            double confidence,
            double x1,
            double y1,
            double x2,
            double y2,
            double areaRatio
    ) {
        this.className = className;
        this.confidence = confidence;
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2;
        this.areaRatio = areaRatio;
    }

    void setReport(ReportEntity report) {
        this.report = report;
    }

    public Long getId() { return id; }
    public String getClassName() { return className; }
    public double getConfidence() { return confidence; }
    public double getX1() { return x1; }
    public double getY1() { return y1; }
    public double getX2() { return x2; }
    public double getY2() { return y2; }
    public double getAreaRatio() { return areaRatio; }
}
