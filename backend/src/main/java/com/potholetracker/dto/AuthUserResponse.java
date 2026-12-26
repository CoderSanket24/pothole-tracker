package com.potholetracker.dto;

import com.potholetracker.entity.UserRole;
import java.util.UUID;

public record AuthUserResponse(
        UUID id,
        String username,
        UserRole role
) {}
