package com.potholetracker.controller;

import com.potholetracker.service.StorageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Duration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/media")
@Tag(name = "Media", description = "Serve staged and submitted report images")
public class MediaController {

    private final StorageService storageService;

    public MediaController(StorageService storageService) {
        this.storageService = storageService;
    }

    @GetMapping("/{bucket}/{key}")
    @Operation(summary = "Fetch a stored image by bucket and server-generated key")
    public ResponseEntity<Resource> getImage(
            @PathVariable String bucket,
            @PathVariable String key
    ) {
        Resource resource = storageService.loadAsResource(bucket, key);
        MediaType mediaType = key.toLowerCase().endsWith(".png")
                ? MediaType.IMAGE_PNG
                : (key.toLowerCase().endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG);

        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.maxAge(Duration.ofHours(24)).cachePublic())
                .body(resource);
    }
}
