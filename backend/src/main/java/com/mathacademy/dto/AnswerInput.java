package com.mathacademy.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;

/** Answer to one question: selected options, a number, or text (TEXT and EXPRESSION). */
public record AnswerInput(
        @NotNull Long questionId,
        @Size(max = 10) List<Long> selectedOptionIds,
        BigDecimal numeric,
        @Size(max = 10000) String text) {
}
