package com.potholetracker.service;

import com.potholetracker.config.AppProperties;
import com.potholetracker.dto.ReverseGeocodeResponse;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class GeocodeService {

    private static final Logger log = LoggerFactory.getLogger(GeocodeService.class);
    private static final int MAX_CACHE_ENTRIES = 500;

    private final RestClient restClient;
    private final AppProperties.Geocoding props;
    private final ConcurrentHashMap<String, ReverseGeocodeResponse> cache = new ConcurrentHashMap<>();

    public GeocodeService(
            @Qualifier("geocodeRestClient") RestClient restClient,
            AppProperties properties
    ) {
        this.restClient = restClient;
        this.props = properties.geocoding();
    }

    @SuppressWarnings("unchecked")
    public ReverseGeocodeResponse reverse(double lat, double lon) {
        if (!props.enabled()) {
            return new ReverseGeocodeResponse(null, null, false);
        }

        // Round to ~11m grid for cache reuse and Nominatim friendliness.
        String cacheKey = String.format(Locale.ROOT, "%.4f,%.4f", lat, lon);
        ReverseGeocodeResponse cached = cache.get(cacheKey);
        if (cached != null) {
            return cached;
        }

        try {
            Map<String, Object> body = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/reverse")
                            .queryParam("lat", lat)
                            .queryParam("lon", lon)
                            .queryParam("format", "jsonv2")
                            .queryParam("zoom", 18)
                            .build())
                    .retrieve()
                    .body(Map.class);

            if (body == null) {
                return new ReverseGeocodeResponse(null, null, false);
            }

            String displayName = asString(body.get("display_name"));
            String areaName = null;
            Object addrObj = body.get("address");
            if (addrObj instanceof Map<?, ?> addr) {
                areaName = firstNonBlank(
                        asString(addr.get("suburb")),
                        asString(addr.get("neighbourhood")),
                        asString(addr.get("quarter")),
                        asString(addr.get("city_district")),
                        asString(addr.get("town")),
                        asString(addr.get("city"))
                );
            }

            ReverseGeocodeResponse result = new ReverseGeocodeResponse(displayName, areaName, true);
            if (cache.size() >= MAX_CACHE_ENTRIES) {
                cache.clear();
            }
            cache.put(cacheKey, result);
            return result;
        } catch (Exception ex) {
            log.warn("Reverse geocoding failed for ({}, {}): {}", lat, lon, ex.getMessage());
            return new ReverseGeocodeResponse(null, null, false);
        }
    }

    private String asString(Object value) {
        return value instanceof String s && !s.isBlank() ? s.trim() : null;
    }

    private String firstNonBlank(String... candidates) {
        for (String c : candidates) {
            if (c != null && !c.isBlank()) {
                return c;
            }
        }
        return null;
    }
}
