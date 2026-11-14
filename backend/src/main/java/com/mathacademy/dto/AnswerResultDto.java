package com.mathacademy.dto;

import com.mathacademy.enums.QuestionType;

import java.math.BigDecimal;
import java.util.List;

/** Graded answer. Expected answers, explanations and option correctness are null when answers are hidden. */
public record AnswerResultDto(
        Long questionId,
        Long answerId,
        int position,
        QuestionType type,
        String prompt,
        List<Long> selectedOptionIds,
        BigDecimal givenNumeric,
        String givenText,
        Boolean correct,
        BigDecimal points,
        BigDecimal maxPoints,
        boolean awaitingCorrection,
        String correctorComment,
        String expectedAnswer,
        String explanation,
        List<OptionDto> options) {
}
