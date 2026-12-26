package com.potholetracker.dto;

import java.time.OffsetDateTime;

public record LoginResponse(
        String accessToken,
        String tokenType,
        OffsetDateTime expiresAt,
        AuthUserResponse user
) {}
