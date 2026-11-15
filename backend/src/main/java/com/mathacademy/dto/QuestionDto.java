package com.mathacademy.dto;

import com.mathacademy.enums.QuestionType;

import java.math.BigDecimal;
import java.util.List;

/** Full question for authoring and corrections (includes expected answers). */
public record QuestionDto(
        Long id,
        int position,
        QuestionType type,
        String prompt,
        BigDecimal points,
        BigDecimal expectedNumeric,
        BigDecimal tolerance,
        String expectedText,
        String expectedExpression,
        String explanation,
        String hint,
        List<OptionDto> options) {
}
