package com.mathacademy.dto;

import java.time.Instant;
import java.util.List;

/** A running quiz attempt: questions without answers and the server-side deadline. */
public record QuizAttemptStartDto(
        Long attemptId,
        int attemptNumber,
        Long quizId,
        String title,
        String description,
        Integer timeLimitMinutes,
        Instant startedAt,
        Instant deadlineAt,
        List<StudentQuestionDto> questions) {
}
