package com.mathacademy.controller;

import com.mathacademy.service.storage.SignedUrlService;
import com.mathacademy.service.storage.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * Serves protected files through signed, expiring URLs issued by {@code GET /api/resources/{id}/access-url}.
 * No Bearer token is needed here: the HMAC signature is the authorization. Supports HTTP range requests (video seeking).
 */
@RestController
@RequiredArgsConstructor
public class FileController {

    private final SignedUrlService signedUrlService;
    private final StorageService storageService;

    @GetMapping(SignedUrlService.FILES_PATH)
    public ResponseEntity<Resource> download(@RequestParam String key,
                                             @RequestParam long exp,
                                             @RequestParam String sig,
                                             @RequestParam(required = false) String name) {
        if (!signedUrlService.verify(key, exp, sig) || !storageService.exists(key)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        Resource file = storageService.load(key);
        MediaType type = MediaTypeFactory.getMediaType(key).orElse(MediaType.APPLICATION_OCTET_STREAM);
        String filename = StringUtils.hasText(name) ? name.replaceAll("[\\r\\n\"]", "_") : "file";
        return ResponseEntity.ok()
                .contentType(type)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(filename, StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePrivate())
                .body(file);
    }
}
