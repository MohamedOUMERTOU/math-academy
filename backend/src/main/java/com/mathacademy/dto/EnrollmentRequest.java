package com.mathacademy.dto;

import jakarta.validation.constraints.NotNull;

public record EnrollmentRequest(@NotNull Long curriculumId) {
}
