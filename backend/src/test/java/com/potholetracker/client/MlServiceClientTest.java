package com.potholetracker.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withException;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.potholetracker.config.AppProperties;
import com.potholetracker.config.CorrelationIdFilter;
import com.potholetracker.dto.MlDetectResponse;
import com.potholetracker.exception.ApiException;
import java.io.IOException;
import java.net.SocketTimeoutException;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class MlServiceClientTest {

    private MockRestServiceServer server;
    private MlServiceClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://ml-internal:8001");
        server = MockRestServiceServer.bindTo(builder).build();

        AppProperties props = new AppProperties(
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.MlService("http://ml-internal:8001", "internal-test-key", 3000, 15000),
                new AppProperties.Storage("./target/unused", 10, 24),
                new AppProperties.Geocoding(false, "https://nominatim.openstreetmap.org", "ua", 3000),
                new AppProperties.Security("s".repeat(32), 60, "admin", "secret"),
                new AppProperties.RateLimit(15, 60)
        );
        client = new MlServiceClient(builder.build(), props);
    }

    @AfterEach
    void tearDown() {
        MDC.clear();
        server.verify();
    }

    @Test
    void sendsAuthAndCorrelationHeadersAndParsesResponse() {
        MDC.put(CorrelationIdFilter.MDC_KEY, "trace-xyz-99");
        String body = """
                {
                  "pothole_count": 1,
                  "severity": "HIGH",
                  "severity_score": 78.4,
                  "max_confidence": 0.92,
                  "boxes": [{
                    "class_name": "pothole",
                    "confidence": 0.92,
                    "x1": 10.0, "y1": 20.0, "x2": 200.0, "y2": 220.0,
                    "area_ratio": 0.12
                  }],
                  "model_name": "best.pt",
                  "conf_threshold": 0.25,
                  "inference_ms": 210.5,
                  "image_width": 640,
                  "image_height": 480,
                  "exif_gps": null,
                  "original_rotated": false,
                  "original_image_b64": "AAAA",
                  "annotated_image_b64": "BBBB",
                  "image_media_type": "image/jpeg"
                }
                """;

        server.expect(requestTo("http://ml-internal:8001/internal/detect"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("X-Internal-API-Key", "internal-test-key"))
                .andExpect(header("X-Correlation-ID", "trace-xyz-99"))
                .andRespond(withSuccess(body, MediaType.APPLICATION_JSON));

        MlDetectResponse response = client.detect(new byte[]{1, 2, 3}, "road.jpg", "image/jpeg", 0.25);
        assertThat(response.potholeCount()).isEqualTo(1);
        assertThat(response.modelName()).isEqualTo("best.pt");
        assertThat(response.boxes()).hasSize(1);
    }

    @Test
    void mapsTimeoutTo504GatewayTimeout() {
        server.expect(requestTo("http://ml-internal:8001/internal/detect"))
                .andRespond(withException(new SocketTimeoutException("Read timed out")));

        assertThatThrownBy(() -> client.detect(new byte[]{1}, "road.jpg", "image/jpeg", 0.25))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.GATEWAY_TIMEOUT);
    }

    @Test
    void mapsConnectionFailureTo503ServiceUnavailable() {
        server.expect(requestTo("http://ml-internal:8001/internal/detect"))
                .andRespond(withException(new IOException("Connection refused")));

        assertThatThrownBy(() -> client.detect(new byte[]{1}, "road.jpg", "image/jpeg", 0.25))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    }

    @Test
    void mapsUpstream500To503And415To415() {
        server.expect(requestTo("http://ml-internal:8001/internal/detect"))
                .andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));
        assertThatThrownBy(() -> client.detect(new byte[]{1}, "road.jpg", "image/jpeg", 0.25))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);

        server.reset();
        server.expect(requestTo("http://ml-internal:8001/internal/detect"))
                .andRespond(withStatus(HttpStatus.UNSUPPORTED_MEDIA_TYPE));
        assertThatThrownBy(() -> client.detect(new byte[]{1}, "bad.gif", "image/gif", 0.25))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    }
}
