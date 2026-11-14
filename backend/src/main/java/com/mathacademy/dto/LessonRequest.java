package com.mathacademy.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record LessonRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 5000) String summary,
        @NotNull @Min(0) @Max(1000) Integer estimatedMinutes) {
}
