package com.potholetracker.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.potholetracker.config.AppProperties;
import com.potholetracker.exception.ApiException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;

class LocalStorageServiceTest {

    @TempDir
    Path tempDir;

    private LocalStorageService storage;

    @BeforeEach
    void setUp() {
        AppProperties props = new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.MlService("http://127.0.0.1:8001", "k", 3000, 15000),
                new AppProperties.Storage(tempDir.toString(), 10, 24),
                new AppProperties.Geocoding(false, "https://nominatim.openstreetmap.org", "ua", 3000),
                new AppProperties.Security("s".repeat(32), 60, "admin", "secret"),
                new AppProperties.RateLimit(15, 60)
        );
        storage = new LocalStorageService(props);
    }

    @Test
    void saveLoadMoveAndDeleteWorkCleanly() throws IOException {
        byte[] content = "jpeg-payload".getBytes(StandardCharsets.UTF_8);
        storage.save(StorageService.BUCKET_STAGING, "abc_orig.jpg", content);

        Resource loaded = storage.loadAsResource(StorageService.BUCKET_STAGING, "abc_orig.jpg");
        assertThat(loaded.getContentAsByteArray()).isEqualTo(content);

        storage.move(StorageService.BUCKET_STAGING, "abc_orig.jpg", StorageService.BUCKET_REPORTS, "rep_orig.jpg");

        assertThatThrownBy(() -> storage.loadAsResource(StorageService.BUCKET_STAGING, "abc_orig.jpg"))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);

        assertThat(storage.loadAsResource(StorageService.BUCKET_REPORTS, "rep_orig.jpg").getContentAsByteArray())
                .isEqualTo(content);

        storage.deleteQuietly(StorageService.BUCKET_REPORTS, "rep_orig.jpg");
        assertThatThrownBy(() -> storage.loadAsResource(StorageService.BUCKET_REPORTS, "rep_orig.jpg"))
                .isInstanceOf(ApiException.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {"../secret.jpg", "..\\secret.jpg", "/etc/passwd", "sub/file.jpg", "bad..key.jpg", ""})
    void rejectsTraversalAndMalformedKeys(String badKey) {
        assertThatThrownBy(() -> storage.loadAsResource(StorageService.BUCKET_STAGING, badKey))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void rejectsUnknownBuckets() {
        assertThatThrownBy(() -> storage.save("unknown", "file.jpg", new byte[]{1, 2}))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.BAD_REQUEST);
    }
}
