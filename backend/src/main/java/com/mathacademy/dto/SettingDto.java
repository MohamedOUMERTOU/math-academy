package com.mathacademy.dto;

import java.time.Instant;

public record SettingDto(String key, String value, String description, Instant updatedAt) {
}
