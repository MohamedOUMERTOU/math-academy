package com.mathacademy.dto;

import com.mathacademy.enums.CurriculumStatus;
import jakarta.validation.constraints.NotNull;

public record CurriculumStatusRequest(@NotNull CurriculumStatus status) {
}
