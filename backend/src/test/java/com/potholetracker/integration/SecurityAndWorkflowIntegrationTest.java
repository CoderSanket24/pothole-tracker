package com.potholetracker.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.potholetracker.client.MlServiceClient;
import com.potholetracker.entity.ReportEntity;
import com.potholetracker.entity.ReportStatus;
import com.potholetracker.entity.SeverityLevel;
import com.potholetracker.entity.UserEntity;
import com.potholetracker.entity.UserRole;
import com.potholetracker.exception.ApiException;
import com.potholetracker.repository.ReportRepository;
import com.potholetracker.repository.UserRepository;
import com.potholetracker.security.JwtService;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SecurityAndWorkflowIntegrationTest {

    private static final Path TEST_MEDIA_DIR = createTempMediaDir();

    @DynamicPropertySource
    static void overrideProperties(DynamicPropertyRegistry registry) {
        registry.add("app.storage.local-dir", TEST_MEDIA_DIR::toString);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ReportRepository reportRepository;

    @Autowired
    private UserRepository userRepository;

    @MockitoBean
    private MlServiceClient mlServiceClient;

    @Test
    void unauthenticatedRequestsToAdminRoutesReturn401ProblemDetail() throws Exception {
        UUID id = UUID.randomUUID();
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        mockMvc.perform(patch("/api/reports/{id}/status", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"VERIFIED\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        mockMvc.perform(delete("/api/reports/{id}", id))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void mlTimeoutAndOutageSurfaceAs504And503ProblemDetailWithCorrelationId() throws Exception {
        MockMultipartFile file = new MockMultipartFile("file", "road.jpg", "image/jpeg", new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF});

        doThrow(new ApiException(HttpStatus.GATEWAY_TIMEOUT, "Detection Service Timeout", "Timed out."))
                .when(mlServiceClient).detect(any(), any(), any(), any());
        mockMvc.perform(multipart("/api/detect").file(file).header("X-Correlation-ID", "it-timeout-1"))
                .andExpect(status().isGatewayTimeout())
                .andExpect(header().string("X-Correlation-ID", "it-timeout-1"))
                .andExpect(jsonPath("$.correlationId").value("it-timeout-1"));

        doThrow(new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Detection Service Unavailable", "Down."))
                .when(mlServiceClient).detect(any(), any(), any(), any());
        mockMvc.perform(multipart("/api/detect").file(file).header("X-Correlation-ID", "it-down-2"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(header().string("X-Correlation-ID", "it-down-2"))
                .andExpect(jsonPath("$.correlationId").value("it-down-2"));
    }

    @Test
    void haversineNearbyAtomicUpvoteAndPostgresStatsWorkTogether() {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        String uniqueArea = "ITArea-" + UUID.randomUUID().toString().substring(0, 8);

        ReportEntity nearActive = saveReport("PH-IT-N1", ReportStatus.OPEN, SeverityLevel.HIGH, 18.52040, 73.85670, uniqueArea, now);
        ReportEntity farActive = saveReport("PH-IT-F1", ReportStatus.OPEN, SeverityLevel.LOW, 18.54000, 73.89000, uniqueArea, now);
        ReportEntity nearResolved = saveReport("PH-IT-R1", ReportStatus.RESOLVED, SeverityLevel.HIGH, 18.52041, 73.85671, uniqueArea, now);
        reportRepository.flush();

        double latDelta = 100.0 / 111_320.0;
        double lonDelta = 100.0 / (111_320.0 * Math.cos(Math.toRadians(18.52040)));
        List<Object[]> nearby = reportRepository.findNearbyActiveRaw(18.52040, 73.85670, latDelta, lonDelta, 100.0);
        List<UUID> nearbyIds = nearby.stream().map(row -> (UUID) row[0]).toList();

        assertThat(nearbyIds).contains(nearActive.getId());
        assertThat(nearbyIds).doesNotContain(farActive.getId(), nearResolved.getId());

        int first = reportRepository.insertUpvoteIfAbsent(nearActive.getId(), "tok-abc");
        int second = reportRepository.insertUpvoteIfAbsent(nearActive.getId(), "tok-abc");
        assertThat(first).isEqualTo(1);
        assertThat(second).isEqualTo(0);

        reportRepository.incrementUpvotes(nearActive.getId());
        assertThat(reportRepository.findUpvoteCount(nearActive.getId())).contains(1);

        Object[] stats = reportRepository.fetchSummaryStatsRaw().getFirst();
        assertThat(((Number) stats[0]).longValue()).isGreaterThanOrEqualTo(3L);
    }

    @Test
    void adminJwtCanTransitionValidLifecycleAndGets409OnIllegalJump() throws Exception {
        ReportEntity report = saveReport(
                "PH-IT-SM-" + UUID.randomUUID().toString().substring(0, 4),
                ReportStatus.OPEN, SeverityLevel.MEDIUM, 18.52, 73.85, "ITArea", OffsetDateTime.now(ZoneOffset.UTC)
        );
        reportRepository.flush();

        UserEntity admin = userRepository.saveAndFlush(new UserEntity(
                UUID.randomUUID(), "it-admin-" + UUID.randomUUID().toString().substring(0, 6),
                "hash", UserRole.ADMIN, OffsetDateTime.now(ZoneOffset.UTC)
        ));
        String token = jwtService.issueToken(admin).token();

        mockMvc.perform(patch("/api/reports/{id}/status", report.getId())
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        mockMvc.perform(patch("/api/reports/{id}/status", report.getId())
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"VERIFIED\",\"note\":\"Confirmed\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VERIFIED"))
                .andExpect(jsonPath("$.statusHistory.length()").value(1));
    }

    private ReportEntity saveReport(
            String code,
            ReportStatus status,
            SeverityLevel severity,
            double lat,
            double lon,
            String area,
            OffsetDateTime now
    ) {
        return reportRepository.save(new ReportEntity(
                UUID.randomUUID(), code, code, "desc", "landmark",
                severity, 70.0, 1, 0.85, status, lat, lon, "addr", area,
                "orig.jpg", "ann.jpg", "best.pt", 0.25, 100.0, now
        ));
    }

    private static Path createTempMediaDir() {
        try {
            return Files.createTempDirectory("pothole-it-media-");
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
