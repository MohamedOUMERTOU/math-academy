package com.mathacademy.dto;

import java.time.Instant;

/** Item waiting for review: {@code kind} = CONTENT (id = content version id), EXERCISE or QUIZ. */
public record ReviewQueueItemDto(
        String kind,
        Long id,
        String title,
        Integer version,
        LessonContextDto lesson,
        String authorName,
        Instant submittedAt) {
}
