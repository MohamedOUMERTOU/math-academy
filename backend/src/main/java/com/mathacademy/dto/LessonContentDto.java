package com.mathacademy.dto;

import com.mathacademy.enums.ContentStatus;

import java.time.Instant;
import java.util.List;

/** One version of a lesson: the course (text and files), its summary and its mind map. */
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
        ResourceDto summary,
        ResourceDto mindMap,
        Instant updatedAt) {
}
