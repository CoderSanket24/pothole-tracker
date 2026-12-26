package com.potholetracker.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Cors cors,
        MlService mlService,
        Storage storage,
        Geocoding geocoding,
        Security security,
        RateLimit rateLimit
) {
    public record Cors(List<String> allowedOrigins) {}

    public record MlService(
            String baseUrl,
            String apiKey,
            int connectTimeoutMs,
            int readTimeoutMs
    ) {}

    public record Storage(
            String localDir,
            int maxUploadMb,
            int stagingRetentionHours
    ) {
        public long maxUploadBytes() {
            return maxUploadMb * 1024L * 1024L;
        }
    }

    public record Geocoding(
            boolean enabled,
            String baseUrl,
            String userAgent,
            int timeoutMs
    ) {}

    public record Security(
            String jwtSecret,
            int jwtExpirationMinutes,
            String adminUsername,
            String adminPassword
    ) {}

    public record RateLimit(
            int detectMaxRequests,
            int detectWindowSeconds
    ) {}
}
