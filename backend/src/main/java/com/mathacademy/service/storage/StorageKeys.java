package com.mathacademy.service.storage;

import com.mathacademy.exception.StorageException;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

/** Key layout shared by every storage backend: {@code <folder>/<yyyy>/<mm>/<uuid>.<ext>}. */
final class StorageKeys {

    private static final Pattern SAFE_FOLDER = Pattern.compile("^[a-z0-9/_-]+$");
    private static final Pattern SAFE_EXTENSION = Pattern.compile("^[a-z0-9]{1,8}$");

    private StorageKeys() {
    }

    /** Rejects empty files and unsafe folders, and returns the cleaned original filename. */
    static String checkedOriginalName(String folder, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new StorageException("Empty file");
        }
        if (!SAFE_FOLDER.matcher(folder).matches()) {
            throw new StorageException("Invalid folder name");
        }
        return StringUtils.cleanPath(file.getOriginalFilename() == null ? "file" : file.getOriginalFilename());
    }

    static String newKey(String folder, String originalFilename) {
        String extension = StringUtils.getFilenameExtension(originalFilename);
        String suffix = extension != null && SAFE_EXTENSION.matcher(extension.toLowerCase(Locale.ROOT)).matches()
                ? "." + extension.toLowerCase(Locale.ROOT) : "";
        LocalDate today = LocalDate.now();
        return "%s/%d/%02d/%s%s".formatted(folder, today.getYear(), today.getMonthValue(), UUID.randomUUID(), suffix);
    }
}
