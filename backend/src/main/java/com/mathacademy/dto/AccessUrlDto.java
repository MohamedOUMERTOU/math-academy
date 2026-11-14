package com.mathacademy.dto;

import com.mathacademy.enums.ResourceType;

import java.time.Instant;

/** Short-lived URL for a protected file (or the external URL of a LINK resource). */
public record AccessUrlDto(String url, Instant expiresAt, String contentType, ResourceType type) {
}
