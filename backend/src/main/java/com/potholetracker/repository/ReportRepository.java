package com.potholetracker.repository;

import com.potholetracker.entity.ReportEntity;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReportRepository extends JpaRepository<ReportEntity, UUID>, JpaSpecificationExecutor<ReportEntity> {

    @Query(value = "SELECT nextval('report_code_seq')", nativeQuery = true)
    long nextReportCodeSequence();

    @Query("""
            SELECT DISTINCT r FROM ReportEntity r
            LEFT JOIN FETCH r.detections
            WHERE r.id = :id
            """)
    Optional<ReportEntity> findByIdWithDetections(@Param("id") UUID id);

    @Modifying
    @Query(value = """
            INSERT INTO report_upvotes (report_id, client_token)
            VALUES (:reportId, :clientToken)
            ON CONFLICT (report_id, client_token) DO NOTHING
            """, nativeQuery = true)
    int insertUpvoteIfAbsent(@Param("reportId") UUID reportId, @Param("clientToken") String clientToken);

    @Modifying
    @Query(value = "UPDATE reports SET upvotes = upvotes + 1, updated_at = NOW() WHERE id = :reportId", nativeQuery = true)
    int incrementUpvotes(@Param("reportId") UUID reportId);

    @Query(value = "SELECT upvotes FROM reports WHERE id = :reportId", nativeQuery = true)
    Optional<Integer> findUpvoteCount(@Param("reportId") UUID reportId);

    @Query(value = """
            SELECT * FROM (
                SELECT
                    r.id,
                    r.code,
                    r.title,
                    r.landmark,
                    r.severity,
                    r.status,
                    r.latitude,
                    r.longitude,
                    r.annotated_image_key,
                    r.created_at,
                    6371000.0 * 2.0 * ASIN(SQRT(LEAST(1.0,
                        POWER(SIN(RADIANS(:lat - r.latitude) / 2.0), 2) +
                        COS(RADIANS(:lat)) * COS(RADIANS(r.latitude)) *
                        POWER(SIN(RADIANS(:lon - r.longitude) / 2.0), 2)
                    ))) AS distance_meters
                FROM reports r
                WHERE r.status IN ('OPEN', 'VERIFIED', 'IN_PROGRESS')
                  AND r.latitude IS NOT NULL
                  AND r.longitude IS NOT NULL
                  AND r.latitude BETWEEN (:lat - :latDelta) AND (:lat + :latDelta)
                  AND r.longitude BETWEEN (:lon - :lonDelta) AND (:lon + :lonDelta)
            ) nearby
            WHERE nearby.distance_meters <= :radiusMeters
            ORDER BY nearby.distance_meters ASC
            LIMIT 10
            """, nativeQuery = true)
    List<Object[]> findNearbyActiveRaw(
            @Param("lat") double lat,
            @Param("lon") double lon,
            @Param("latDelta") double latDelta,
            @Param("lonDelta") double lonDelta,
            @Param("radiusMeters") double radiusMeters
    );

    @Query(value = """
            SELECT
                COUNT(*) AS total_reports,
                COUNT(*) FILTER (WHERE status = 'OPEN') AS open_reports,
                COUNT(*) FILTER (WHERE status = 'VERIFIED') AS verified_reports,
                COUNT(*) FILTER (WHERE status = 'IN_PROGRESS') AS in_progress_reports,
                COUNT(*) FILTER (WHERE status = 'RESOLVED') AS resolved_reports,
                COUNT(*) FILTER (WHERE status = 'REJECTED') AS rejected_reports,
                COUNT(*) FILTER (WHERE severity = 'HIGH' AND status IN ('OPEN', 'VERIFIED', 'IN_PROGRESS')) AS high_severity_open,
                COALESCE(SUM(pothole_count), 0) AS total_potholes_detected,
                AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600.0)
                    FILTER (WHERE status = 'RESOLVED' AND resolved_at IS NOT NULL) AS avg_resolution_hours,
                COUNT(*) FILTER (WHERE severity = 'LOW') AS low_count,
                COUNT(*) FILTER (WHERE severity = 'MEDIUM') AS medium_count,
                COUNT(*) FILTER (WHERE severity = 'HIGH') AS high_count
            FROM reports
            """, nativeQuery = true)
    List<Object[]> fetchSummaryStatsRaw();

    @Query(value = """
            SELECT TO_CHAR(DATE_TRUNC('day', created_at AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS day,
                   COUNT(*) AS report_count
            FROM reports
            WHERE created_at >= :since
            GROUP BY day
            ORDER BY day ASC
            """, nativeQuery = true)
    List<Object[]> fetchDailyTrendRaw(@Param("since") OffsetDateTime since);

    @Query(value = """
            SELECT area_name,
                   COUNT(*) AS report_count,
                   COUNT(*) FILTER (WHERE severity = 'HIGH') AS high_count
            FROM reports
            WHERE area_name IS NOT NULL AND BTRIM(area_name) <> ''
            GROUP BY area_name
            ORDER BY report_count DESC, high_count DESC
            LIMIT 10
            """, nativeQuery = true)
    List<Object[]> fetchTopAreasRaw();
}
