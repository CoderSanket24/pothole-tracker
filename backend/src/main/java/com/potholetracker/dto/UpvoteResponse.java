package com.potholetracker.dto;

import java.util.UUID;

public record UpvoteResponse(UUID reportId, int upvotes, boolean newlyAdded) {}
