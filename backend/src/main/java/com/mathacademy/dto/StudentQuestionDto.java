package com.mathacademy.dto;

import com.mathacademy.enums.QuestionType;

import java.math.BigDecimal;
import java.util.List;

/** Question without its answers. {@code hint}: optional help the student may reveal (exercises only). */
public record StudentQuestionDto(
        Long id,
        int position,
        QuestionType type,
        String prompt,
        BigDecimal points,
        String hint,
        List<OptionDto> options) {
}
