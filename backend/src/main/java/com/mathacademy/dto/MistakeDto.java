package com.mathacademy.dto;

import java.time.Instant;

/**
 * A question the student got wrong in their latest attempt at an exercise ("cahier d'erreurs").
 * {@code due}: enough days have passed for the question to be worth trying again.
 */
public record MistakeDto(
        Long exerciseId,
        String exerciseTitle,
        Long chapterId,
        String chapterTitle,
        Long attemptId,
        Instant answeredAt,
        boolean due,
        String hint,
        AnswerResultDto answer) {
}
