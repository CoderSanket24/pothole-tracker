package com.potholetracker.client;

import com.potholetracker.config.AppProperties;
import com.potholetracker.config.CorrelationIdFilter;
import com.potholetracker.dto.MlDetectResponse;
import com.potholetracker.dto.MlHealthResponse;
import com.potholetracker.exception.ApiException;
import java.net.SocketTimeoutException;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Component
public class MlServiceClient {

    private static final Logger log = LoggerFactory.getLogger(MlServiceClient.class);
    private static final String API_KEY_HEADER = "X-Internal-API-Key";

    private final RestClient restClient;
    private final AppProperties.MlService mlProperties;

    public MlServiceClient(
            @Qualifier("mlRestClient") RestClient restClient,
            AppProperties properties
    ) {
        this.restClient = restClient;
        this.mlProperties = properties.mlService();
    }

    public MlHealthResponse checkHealth() {
        return restClient.get()
                .uri("/health")
                .headers(headers -> {
                    String corrId = MDC.get(CorrelationIdFilter.MDC_KEY);
                    if (corrId != null && !corrId.isBlank()) {
                        headers.set(CorrelationIdFilter.HEADER_NAME, corrId);
                    }
                })
                .retrieve()
                .body(MlHealthResponse.class);
    }

    public MlDetectResponse detect(byte[] imageBytes, String filename, String contentType, Double conf) {
        String safeName = (filename == null || filename.isBlank()) ? "upload.jpg" : filename;
        ByteArrayResource fileResource = new ByteArrayResource(imageBytes) {
            @Override
            public String getFilename() {
                return safeName;
            }
        };

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", fileResource);
        if (conf != null) {
            body.add("conf", conf.toString());
        }

        String corrId = MDC.get(CorrelationIdFilter.MDC_KEY);
        try {
            MlDetectResponse response = restClient.post()
                    .uri("/internal/detect")
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .headers(headers -> {
                        if (mlProperties.apiKey() != null && !mlProperties.apiKey().isBlank()) {
                            headers.set(API_KEY_HEADER, mlProperties.apiKey());
                        }
                        if (corrId != null && !corrId.isBlank()) {
                            headers.set(CorrelationIdFilter.HEADER_NAME, corrId);
                        }
                    })
                    .body(body)
                    .retrieve()
                    .body(MlDetectResponse.class);

            if (response == null) {
                throw new ApiException(
                        HttpStatus.BAD_GATEWAY,
                        "Invalid ML Response",
                        "Detection service returned an empty response."
                );
            }
            return response;
        } catch (ResourceAccessException ex) {
            boolean timedOut = hasTimeoutCause(ex);
            if (timedOut) {
                log.warn("ML service timed out (contentType={}): {}", contentType, ex.getMessage());
                throw new ApiException(
                        HttpStatus.GATEWAY_TIMEOUT,
                        "Detection Service Timeout",
                        "The pothole detection service timed out. Please try again.",
                        ex
                );
            }
            log.warn("ML service unreachable: {}", ex.getMessage());
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Detection Service Unavailable",
                    "The pothole detection service is currently unavailable.",
                    ex
            );
        } catch (RestClientResponseException ex) {
            int code = ex.getStatusCode().value();
            if (code == 400 || code == 413 || code == 415 || code == 422) {
                HttpStatus mapped = Objects.requireNonNullElse(HttpStatus.resolve(code), HttpStatus.BAD_REQUEST);
                throw new ApiException(
                        mapped,
                        "Image Validation Failed",
                        "The uploaded image was rejected by the detection service.",
                        ex
                );
            }
            log.error("ML service returned status {}: {}", code, ex.getMessage());
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Detection Service Error",
                    "The pothole detection service failed to process the image.",
                    ex
            );
        }
    }

    private boolean hasTimeoutCause(Throwable ex) {
        Throwable cursor = ex;
        while (cursor != null) {
            if (cursor instanceof SocketTimeoutException) {
                return true;
            }
            cursor = cursor.getCause();
        }
        return false;
    }
}
