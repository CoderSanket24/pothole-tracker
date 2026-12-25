package com.potholetracker.service;

import org.springframework.core.io.Resource;

public interface StorageService {
    String BUCKET_STAGING = "staging";
    String BUCKET_REPORTS = "reports";

    String save(String bucket, String key, byte[] content);

    void move(String sourceBucket, String sourceKey, String targetBucket, String targetKey);

    Resource loadAsResource(String bucket, String key);

    void deleteQuietly(String bucket, String key);

    String buildPublicUrl(String bucket, String key);
}
