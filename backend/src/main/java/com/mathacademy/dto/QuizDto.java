package com.mathacademy.dto;

import com.mathacademy.enums.AnswerVisibility;
import com.mathacademy.enums.ContentStatus;

import java.time.Instant;
import java.util.List;

/** Quiz as seen by its teacher or an admin. */
public record QuizDto(
        Long id,
        Long chapterId,
        String title,
        String description,
        Integer timeLimitMinutes,
        int maxAttempts,
        int passingScorePct,
        AnswerVisibility showAnswers,
        boolean shuffleQuestions,
        int position,
        ContentStatus status,
        String reviewComment,
        boolean locked,
        long attemptCount,
        List<QuestionDto> questions,
        Instant updatedAt) {
}
