package com.mathacademy.dto;

import com.mathacademy.enums.MathLevel;
import com.mathacademy.enums.Stream;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/** Create/update payload for a curriculum (admin only). */
public record CurriculumRequest(
        @NotBlank @Size(max = 200) String title,
        @NotBlank @Size(max = 5000) String description,
        @NotNull MathLevel level,
        Stream stream,
        @DecimalMin("0.00") @Digits(integer = 8, fraction = 2) BigDecimal price,
        Boolean featured) {
}
