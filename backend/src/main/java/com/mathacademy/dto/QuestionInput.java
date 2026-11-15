package com.mathacademy.dto;

import com.mathacademy.enums.QuestionType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/**
 * One question of an exercise or quiz. Options for MULTIPLE_CHOICE / TRUE_FALSE; expectedNumeric (+ tolerance)
 * for NUMERIC; expectedExpression for EXPRESSION; expectedText = model answer of a TEXT question.
 * {@code hint} is kept for exercises only; {@code explanation} is the worked solution shown after answering
 * (one step per paragraph).
 */
public record QuestionInput(
        @NotNull QuestionType type,
        @NotBlank @Size(max = 5000) String prompt,
        @NotNull @DecimalMin("0") @DecimalMax("1000") BigDecimal points,
        BigDecimal expectedNumeric,
        @DecimalMin("0") BigDecimal tolerance,
        @Size(max = 5000) String expectedText,
        @Size(max = 500) String expectedExpression,
        @Size(max = 5000) String explanation,
        @Size(max = 2000) String hint,
        @Size(max = 10) List<@Valid OptionInput> options) {
}
