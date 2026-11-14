package com.mathacademy.dto;

import jakarta.validation.constraints.NotNull;

public record AssignmentRequest(@NotNull Long teacherId) {
}
