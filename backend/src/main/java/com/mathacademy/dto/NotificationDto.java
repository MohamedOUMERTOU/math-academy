package com.mathacademy.dto;

import com.mathacademy.enums.NotificationType;

import java.time.Instant;

public record NotificationDto(Long id, NotificationType type, String title, String message, String link,
                              boolean read, Instant createdAt) {
}
