package com.mathacademy.dto;

import java.time.Instant;

public record ActivityDto(String type, String title, String description, String link, Instant occurredAt) {
}
