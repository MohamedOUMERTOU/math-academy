package com.mathacademy.dto;

import java.time.Instant;
import java.util.List;

/** A question under a lesson with its answers. {@code answered}: the teacher (or an administrator) replied. */
public record LessonQuestionDto(
        Long id,
        Long lessonId,
        String lessonTitle,
        String curriculumTitle,
        String authorName,
        boolean mine,
        boolean canDelete,
        boolean answered,
        String body,
        Instant createdAt,
        List<LessonAnswerDto> answers) {
}
