package com.potholetracker.health;

import com.potholetracker.client.MlServiceClient;
import com.potholetracker.dto.MlHealthResponse;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;

@Component("mlService")
public class MlServiceHealthIndicator implements HealthIndicator {

    private final MlServiceClient mlServiceClient;

    public MlServiceHealthIndicator(MlServiceClient mlServiceClient) {
        this.mlServiceClient = mlServiceClient;
    }

    @Override
    public Health health() {
        try {
            MlHealthResponse response = mlServiceClient.checkHealth();
            if (response != null && response.modelLoaded()) {
                return Health.up()
                        .withDetail("modelName", response.modelName())
                        .withDetail("classes", response.classNames())
                        .build();
            }
            return Health.down()
                    .withDetail("reason", "ML model is not loaded")
                    .build();
        } catch (Exception ex) {
            return Health.down()
                    .withDetail("reason", "ML service unreachable")
                    .withDetail("error", ex.getMessage())
                    .build();
        }
    }
}
