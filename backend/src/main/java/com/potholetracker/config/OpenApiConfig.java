package com.potholetracker.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI potholeTrackerOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("Pothole Tracker Core API")
                        .version("1.0.0")
                        .description("Spring Boot public gateway for pothole detection, geo-tracking, and analytics."));
    }
}
