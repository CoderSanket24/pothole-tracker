package com.potholetracker.controller;

import com.potholetracker.dto.ReverseGeocodeResponse;
import com.potholetracker.service.GeocodeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/geocode")
@Validated
@Tag(name = "Geocoding", description = "Optional reverse geocoding via OpenStreetMap Nominatim")
public class GeocodeController {

    private final GeocodeService geocodeService;

    public GeocodeController(GeocodeService geocodeService) {
        this.geocodeService = geocodeService;
    }

    @GetMapping("/reverse")
    @Operation(summary = "Reverse geocode latitude/longitude to address and locality")
    public ReverseGeocodeResponse reverse(
            @RequestParam @DecimalMin("-90.0") @DecimalMax("90.0") double lat,
            @RequestParam @DecimalMin("-180.0") @DecimalMax("180.0") double lon
    ) {
        return geocodeService.reverse(lat, lon);
    }
}
