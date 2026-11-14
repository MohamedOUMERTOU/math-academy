package com.mathacademy.dto;

import com.mathacademy.enums.AttemptStatus;
import com.mathacademy.enums.ExerciseDifficulty;

import java.math.BigDecimal;

public record ExerciseSummaryDto(
        Long id,
        String title,
        ExerciseDifficulty difficulty,
        int questionCount,
        int attemptCount,
        AttemptStatus lastStatus,
        BigDecimal bestScore,
        BigDecimal maxScore) {
}
