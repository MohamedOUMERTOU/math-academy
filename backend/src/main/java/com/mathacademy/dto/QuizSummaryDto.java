package com.mathacademy.dto;

public record QuizSummaryDto(
        Long id,
        String title,
        String description,
        Integer timeLimitMinutes,
        int questionCount,
        int maxAttempts,
        int attemptsUsed,
        Integer bestScorePct,
        Boolean passed,
        Long inProgressAttemptId) {
}
