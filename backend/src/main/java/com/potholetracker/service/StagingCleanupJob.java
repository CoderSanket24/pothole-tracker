package com.potholetracker.service;

import com.potholetracker.entity.StagedDetectionEntity;
import com.potholetracker.repository.StagedDetectionRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class StagingCleanupJob {

    private static final Logger log = LoggerFactory.getLogger(StagingCleanupJob.class);

    private final StagedDetectionRepository stagedRepository;
    private final StorageService storageService;

    public StagingCleanupJob(StagedDetectionRepository stagedRepository, StorageService storageService) {
        this.stagedRepository = stagedRepository;
        this.storageService = storageService;
    }

    @Scheduled(fixedDelayString = "PT1H", initialDelayString = "PT2M")
    @Transactional
    public void purgeExpiredStagedDetections() {
        List<StagedDetectionEntity> expired = stagedRepository.findByExpiresAtBefore(OffsetDateTime.now(ZoneOffset.UTC));
        if (expired.isEmpty()) {
            return;
        }
        for (StagedDetectionEntity item : expired) {
            storageService.deleteQuietly(StorageService.BUCKET_STAGING, item.getOriginalImageKey());
            storageService.deleteQuietly(StorageService.BUCKET_STAGING, item.getAnnotatedImageKey());
        }
        stagedRepository.deleteAllInBatch(expired);
        log.info("Purged {} expired staged detection(s).", expired.size());
    }
}
