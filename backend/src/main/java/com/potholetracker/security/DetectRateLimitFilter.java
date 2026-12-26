package com.potholetracker.security;

import com.potholetracker.config.AppProperties;
import com.potholetracker.config.CorrelationIdFilter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.ObjectMapper;

/**
 * In-memory sliding-window per-IP rate limiter protecting CPU-intensive POST /api/detect.
 * For multi-instance cloud deployments, replace the map with Redis / Bucket4j.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
public class DetectRateLimitFilter extends OncePerRequestFilter {

    private static final int MAX_TRACKED_IPS = 2000;

    private final int maxRequests;
    private final long windowMs;
    private final ObjectMapper objectMapper;
    private final ConcurrentHashMap<String, Deque<Long>> requestWindows = new ConcurrentHashMap<>();

    public DetectRateLimitFilter(AppProperties properties, ObjectMapper objectMapper) {
        this.maxRequests = Math.max(1, properties.rateLimit().detectMaxRequests());
        this.windowMs = Math.max(1, properties.rateLimit().detectWindowSeconds()) * 1000L;
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !(HttpMethod.POST.matches(request.getMethod()) && "/api/detect".equals(request.getServletPath()));
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String ip = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        long now = System.currentTimeMillis();
        long cutoff = now - windowMs;

        if (requestWindows.size() > MAX_TRACKED_IPS) {
            requestWindows.entrySet().removeIf(entry -> {
                synchronized (entry.getValue()) {
                    evictExpired(entry.getValue(), cutoff);
                    return entry.getValue().isEmpty();
                }
            });
        }

        Deque<Long> timestamps = requestWindows.computeIfAbsent(ip, k -> new ArrayDeque<>());
        long retryAfterSeconds = 0;
        boolean allowed;

        synchronized (timestamps) {
            evictExpired(timestamps, cutoff);
            if (timestamps.size() >= maxRequests) {
                allowed = false;
                long oldest = timestamps.peekFirst() != null ? timestamps.peekFirst() : now;
                retryAfterSeconds = Math.max(1L, ((oldest + windowMs) - now + 999L) / 1000L);
            } else {
                timestamps.addLast(now);
                allowed = true;
            }
        }

        if (!allowed) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);

            ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many detection requests from this IP. Please retry in %d second(s).".formatted(retryAfterSeconds)
            );
            problem.setTitle("Rate Limit Exceeded");
            problem.setType(URI.create("https://pothole-tracker.local/errors/429"));
            String corrId = MDC.get(CorrelationIdFilter.MDC_KEY);
            if (corrId != null && !corrId.isBlank()) {
                problem.setProperty("correlationId", corrId);
            }
            objectMapper.writeValue(response.getOutputStream(), problem);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private void evictExpired(Deque<Long> timestamps, long cutoff) {
        while (!timestamps.isEmpty() && timestamps.peekFirst() <= cutoff) {
            timestamps.pollFirst();
        }
    }
}
