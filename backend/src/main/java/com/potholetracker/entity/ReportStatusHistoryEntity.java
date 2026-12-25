package com.potholetracker.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "report_status_history")
public class ReportStatusHistoryEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "report_id", nullable = false)
    private ReportEntity report;

    @Enumerated(EnumType.STRING)
    @Column(name = "from_status", length = 24)
    private ReportStatus fromStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "to_status", nullable = false, length = 24)
    private ReportStatus toStatus;

    @Column(columnDefinition = "TEXT")
    private String note;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "changed_at", nullable = false)
    private OffsetDateTime changedAt;

    protected ReportStatusHistoryEntity() {}

    public ReportStatusHistoryEntity(
            ReportStatus fromStatus,
            ReportStatus toStatus,
            String note,
            UUID updatedBy,
            OffsetDateTime changedAt
    ) {
        this.fromStatus = fromStatus;
        this.toStatus = toStatus;
        this.note = note;
        this.updatedBy = updatedBy;
        this.changedAt = changedAt;
    }

    void setReport(ReportEntity report) {
        this.report = report;
    }

    public Long getId() { return id; }
    public ReportStatus getFromStatus() { return fromStatus; }
    public ReportStatus getToStatus() { return toStatus; }
    public String getNote() { return note; }
    public UUID getUpdatedBy() { return updatedBy; }
    public OffsetDateTime getChangedAt() { return changedAt; }
}
