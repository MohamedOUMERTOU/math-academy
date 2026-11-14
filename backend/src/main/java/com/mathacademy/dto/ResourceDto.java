package com.mathacademy.dto;

import com.mathacademy.enums.ResourceType;

import java.time.Instant;

public record ResourceDto(
        Long id,
        Long contentId,
        String title,
        ResourceType type,
        String externalUrl,
        String originalFilename,
        String contentType,
        Long sizeBytes,
        int position,
        Instant createdAt) {
}
