package com.mathacademy.dto;

import com.mathacademy.enums.EnrollmentStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record EnrollmentStatusRequest(
        @NotNull EnrollmentStatus status,
        @Size(max = 2000) String note) {
}
