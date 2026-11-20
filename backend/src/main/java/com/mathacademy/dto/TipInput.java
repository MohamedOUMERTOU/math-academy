package com.mathacademy.dto;

import com.mathacademy.enums.TipTarget;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** One tip as the teacher writes it (Markdown with $...$ formulas). */
public record TipInput(@NotNull TipTarget targetType, Long targetId, @NotBlank @Size(max = 2000) String body) {
}
