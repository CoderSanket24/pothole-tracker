package com.potholetracker.config;

import java.time.Duration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.client.RestClient;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@EnableScheduling
@EnableConfigurationProperties(AppProperties.class)
public class WebConfig implements WebMvcConfigurer {

    private final AppProperties properties;

    public WebConfig(AppProperties properties) {
        this.properties = properties;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] origins = properties.cors().allowedOrigins().toArray(String[]::new);
        registry.addMapping("/api/**")
                .allowedOrigins(origins)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .exposedHeaders(CorrelationIdFilter.HEADER_NAME)
                .allowCredentials(true)
                .maxAge(3600);
    }

    @Bean("mlRestClient")
    public RestClient mlRestClient(RestClient.Builder builder, AppProperties appProperties) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(appProperties.mlService().connectTimeoutMs()));
        requestFactory.setReadTimeout(Duration.ofMillis(appProperties.mlService().readTimeoutMs()));

        return builder
                .baseUrl(appProperties.mlService().baseUrl())
                .requestFactory(requestFactory)
                .build();
    }

    @Bean("geocodeRestClient")
    public RestClient geocodeRestClient(RestClient.Builder builder, AppProperties appProperties) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(appProperties.geocoding().timeoutMs()));
        requestFactory.setReadTimeout(Duration.ofMillis(appProperties.geocoding().timeoutMs()));

        return builder
                .baseUrl(appProperties.geocoding().baseUrl())
                .defaultHeader("User-Agent", appProperties.geocoding().userAgent())
                .requestFactory(requestFactory)
                .build();
    }
}
