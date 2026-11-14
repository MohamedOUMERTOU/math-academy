package com.mathacademy.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record CorrectionRequest(
        @NotNull @DecimalMin("0") BigDecimal points,
        @Size(max = 2000) String comment) {
}
