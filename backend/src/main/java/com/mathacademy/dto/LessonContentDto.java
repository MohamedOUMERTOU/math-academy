package com.mathacademy.dto;

import com.mathacademy.enums.ContentStatus;

import java.time.Instant;
import java.util.List;

public record LessonContentDto(
        Long id,
        Long lessonId,
        int version,
        String bodyMarkdown,
        ContentStatus status,
        String authorName,
        Instant submittedAt,
        Instant publishedAt,
        String reviewComment,
        List<ResourceDto> resources,
        List<LessonTipDto> tips,
        List<SeriesDto> series,
        Instant updatedAt) {
}
