package com.mathacademy.dto;

import java.time.Instant;

public record ContactMessageDto(Long id, String name, String email, String subject, String message,
                                boolean handled, Instant createdAt) {
}
