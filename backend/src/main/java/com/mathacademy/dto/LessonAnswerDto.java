package com.mathacademy.dto;

import java.time.Instant;

public record LessonAnswerDto(
        Long id,
        String authorName,
        boolean byTeacher,
        boolean mine,
        boolean canDelete,
        String body,
        Instant createdAt) {
}
