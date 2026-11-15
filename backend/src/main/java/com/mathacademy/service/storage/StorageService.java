package com.mathacademy.service.storage;

import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

import java.util.Optional;

/**
 * Storage abstraction. The database only keeps the returned key.
 * Implementations: {@link LocalFileStorageService} ({@code academy.storage.type=local}, default)
 * and {@link S3StorageService} ({@code academy.storage.type=s3}, MinIO or any S3-compatible store).
 */
public interface StorageService {

    /** Stores the file under {@code folder} and returns its metadata (including the generated key). */
    StoredObject store(String folder, MultipartFile file);

    /** Loads a stored object as a Spring {@link Resource} (supports HTTP range requests when streamed). */
    Resource load(String key);

    /** Deletes the object; missing objects are ignored. */
    void delete(String key);

    boolean exists(String key);

    /**
     * Short-lived URL the browser can load straight from the store (S3 pre-signed URL).
     * Empty means the store has none, and files are served through {@link SignedUrlService} instead.
     */
    default Optional<SignedUrlService.SignedUrl> presignedUrl(String key, String downloadName) {
        return Optional.empty();
    }
}
