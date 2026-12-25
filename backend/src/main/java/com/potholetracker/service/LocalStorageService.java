package com.potholetracker.service;

import com.potholetracker.config.AppProperties;
import com.potholetracker.exception.ApiException;
import java.io.IOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class LocalStorageService implements StorageService {

    private static final Logger log = LoggerFactory.getLogger(LocalStorageService.class);
    private static final Set<String> ALLOWED_BUCKETS = Set.of(BUCKET_STAGING, BUCKET_REPORTS);
    private static final Pattern SAFE_KEY = Pattern.compile("^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$");

    private final Path rootDir;

    public LocalStorageService(AppProperties properties) {
        this.rootDir = Path.of(properties.storage().localDir()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(rootDir.resolve(BUCKET_STAGING));
            Files.createDirectories(rootDir.resolve(BUCKET_REPORTS));
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to initialize local media directories at " + rootDir, ex);
        }
    }

    @Override
    public String save(String bucket, String key, byte[] content) {
        Path target = resolveSafePath(bucket, key);
        try {
            Files.createDirectories(target.getParent());
            Files.write(target, content);
            return key;
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Storage Error", "Failed to save image file.", ex);
        }
    }

    @Override
    public void move(String sourceBucket, String sourceKey, String targetBucket, String targetKey) {
        Path src = resolveSafePath(sourceBucket, sourceKey);
        Path dst = resolveSafePath(targetBucket, targetKey);
        try {
            Files.createDirectories(dst.getParent());
            try {
                Files.move(src, dst, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException ex) {
                Files.move(src, dst, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Storage Error", "Failed to promote staged image.", ex);
        }
    }

    @Override
    public Resource loadAsResource(String bucket, String key) {
        Path target = resolveSafePath(bucket, key);
        if (!Files.exists(target) || !Files.isRegularFile(target)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Image Not Found", "Requested image does not exist.");
        }
        return new FileSystemResource(target);
    }

    @Override
    public void deleteQuietly(String bucket, String key) {
        if (key == null || key.isBlank()) {
            return;
        }
        try {
            Path target = resolveSafePath(bucket, key);
            Files.deleteIfExists(target);
        } catch (Exception ex) {
            log.warn("Could not delete stored file {}/{}: {}", bucket, key, ex.getMessage());
        }
    }

    @Override
    public String buildPublicUrl(String bucket, String key) {
        return "/api/media/" + bucket + "/" + key;
    }

    Path resolveSafePath(String bucket, String key) {
        if (bucket == null || !ALLOWED_BUCKETS.contains(bucket)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Storage Bucket", "Unsupported media bucket.");
        }
        if (key == null || !SAFE_KEY.matcher(key).matches() || key.contains("..")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Image Key", "Invalid media file key.");
        }
        Path bucketRoot = rootDir.resolve(bucket).normalize();
        Path resolved = bucketRoot.resolve(key).normalize();
        if (!resolved.startsWith(bucketRoot)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid Image Key", "Path traversal attempt rejected.");
        }
        return resolved;
    }
}
