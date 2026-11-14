package com.mathacademy.dto;

import com.mathacademy.enums.QuestionType;

import java.math.BigDecimal;
import java.util.List;

/** Question without its answers. */
public record StudentQuestionDto(
        Long id,
        int position,
        QuestionType type,
        String prompt,
        BigDecimal points,
        List<OptionDto> options) {
}
