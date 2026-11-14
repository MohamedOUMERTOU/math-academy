package com.mathacademy.service;

import com.mathacademy.enums.ResourceType;
import com.mathacademy.exception.BusinessException;
import org.springframework.web.multipart.MultipartFile;

import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Whitelist of accepted upload types (by MIME type) and size limits per resource type. */
public final class FileValidation {

    public static final long MAX_IMAGE_BYTES = 5L * 1024 * 1024;
    public static final long MAX_DOCUMENT_BYTES = 50L * 1024 * 1024;

    private static final Map<ResourceType, Set<String>> ALLOWED = Map.of(
            ResourceType.PDF, Set.of("application/pdf"),
            ResourceType.VIDEO, Set.of("video/mp4", "video/webm", "video/ogg"),
            ResourceType.IMAGE, Set.of("image/png", "image/jpeg", "image/webp", "image/gif"),
            ResourceType.DOCUMENT, Set.of(
                    "application/msword",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "application/vnd.ms-powerpoint",
                    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
                    "application/vnd.ms-excel",
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    "text/plain",
                    "application/zip"));

    private FileValidation() {
    }

    /** Detects the resource type from the MIME type, or rejects the file. */
    public static ResourceType detectType(MultipartFile file) {
        String contentType = normalized(file);
        return ALLOWED.entrySet().stream()
                .filter(e -> e.getValue().contains(contentType))
                .map(Map.Entry::getKey)
                .findFirst()
                .orElseThrow(() -> BusinessException.badRequest("Type de fichier non pris en charge : " + contentType));
    }

    public static void validate(MultipartFile file, ResourceType type) {
        if (file == null || file.isEmpty()) {
            throw BusinessException.badRequest("Le fichier est vide");
        }
        if (type == ResourceType.LINK) {
            throw BusinessException.badRequest("Une ressource de type lien n'a pas de fichier");
        }
        String contentType = normalized(file);
        if (!ALLOWED.getOrDefault(type, Set.of()).contains(contentType)) {
            throw BusinessException.badRequest("Le type de fichier " + contentType + " n'est pas autorisé pour " + type);
        }
        if (type == ResourceType.IMAGE && file.getSize() > MAX_IMAGE_BYTES) {
            throw BusinessException.badRequest("Les images sont limitées à 5 Mo");
        }
        if ((type == ResourceType.PDF || type == ResourceType.DOCUMENT) && file.getSize() > MAX_DOCUMENT_BYTES) {
            throw BusinessException.badRequest("Les documents sont limités à 50 Mo");
        }
    }

    private static String normalized(MultipartFile file) {
        String ct = file.getContentType();
        if (ct == null) {
            return "application/octet-stream";
        }
        int semicolon = ct.indexOf(';');
        return (semicolon >= 0 ? ct.substring(0, semicolon) : ct).trim().toLowerCase(Locale.ROOT);
    }
}
