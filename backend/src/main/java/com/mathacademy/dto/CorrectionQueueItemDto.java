package com.mathacademy.dto;

import java.time.Instant;

public record CorrectionQueueItemDto(
        Long attemptId,
        Long exerciseId,
        String exerciseTitle,
        LessonContextDto chapter,
        String studentName,
        Instant submittedAt,
        int answersToCorrect) {
}
