package com.mathacademy.service.storage;

import com.mathacademy.config.AcademyProperties;
import com.mathacademy.exception.StorageException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/** Stores files on a local directory (a Docker volume in containers). */
@Slf4j
@Service
@ConditionalOnProperty(prefix = "academy.storage", name = "type", havingValue = "local", matchIfMissing = true)
public class LocalFileStorageService implements StorageService {

    private final Path root;

    public LocalFileStorageService(AcademyProperties properties) {
        this.root = Path.of(properties.storage().localRoot()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new StorageException("Cannot create storage root " + root, e);
        }
        log.info("Local file storage at {}", root);
    }

    @Override
    public StoredObject store(String folder, MultipartFile file) {
        String original = StorageKeys.checkedOriginalName(folder, file);
        String key = StorageKeys.newKey(folder, original);

        Path target = resolve(key);
        try (InputStream in = file.getInputStream()) {
            Files.createDirectories(target.getParent());
            Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new StorageException("Failed to store file", e);
        }
        return new StoredObject(key, original, file.getContentType(), file.getSize());
    }

    @Override
    public Resource load(String key) {
        Path path = resolve(key);
        if (!Files.isRegularFile(path)) {
            throw new StorageException("File not found: " + key);
        }
        return new FileSystemResource(path);
    }

    @Override
    public void delete(String key) {
        if (key == null) {
            return;
        }
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException e) {
            log.warn("Could not delete {}: {}", key, e.getMessage());
        }
    }

    @Override
    public boolean exists(String key) {
        return key != null && Files.isRegularFile(resolve(key));
    }

    /** Resolves a key inside the root and rejects path traversal ("../"). */
    private Path resolve(String key) {
        Path path = root.resolve(key).normalize();
        if (!path.startsWith(root)) {
            throw new StorageException("Invalid storage key");
        }
        return path;
    }
}
