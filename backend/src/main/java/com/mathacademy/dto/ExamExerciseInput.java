package com.mathacademy.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/** One exercise of a past exam. Statement and solution are Markdown with KaTeX formulas, both optional. */
public record ExamExerciseInput(
        @NotBlank @Size(max = 200) String title,
        Long chapterId,
        @DecimalMin("0") @DecimalMax("100") BigDecimal points,
        @Size(max = 20000) String statement,
        @Size(max = 20000) String solution) {
}
