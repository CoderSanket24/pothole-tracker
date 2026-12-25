package com.potholetracker.controller;

import com.potholetracker.dto.DetectionPreviewResponse;
import com.potholetracker.service.DetectionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/detect")
@Tag(name = "Detection", description = "Run YOLOv8 pothole detection and stage preview images")
public class DetectController {

    private final DetectionService detectionService;

    public DetectController(DetectionService detectionService) {
        this.detectionService = detectionService;
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload a road photo for pothole detection preview")
    public DetectionPreviewResponse detect(
            @RequestPart("file") MultipartFile file,
            @RequestParam(value = "conf", required = false) Double conf
    ) {
        return detectionService.detectAndStage(file, conf);
    }
}
