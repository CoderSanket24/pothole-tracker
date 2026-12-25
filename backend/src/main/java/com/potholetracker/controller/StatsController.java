package com.potholetracker.controller;

import com.potholetracker.dto.StatsResponse;
import com.potholetracker.service.StatsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/stats")
@Tag(name = "Analytics", description = "Dashboard KPIs, trend series, and hotspot areas")
public class StatsController {

    private final StatsService statsService;

    public StatsController(StatsService statsService) {
        this.statsService = statsService;
    }

    @GetMapping
    @Operation(summary = "Retrieve aggregated report statistics")
    public StatsResponse getStats(@RequestParam(defaultValue = "30") int days) {
        return statsService.getStats(days);
    }
}
