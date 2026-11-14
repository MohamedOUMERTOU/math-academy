package com.mathacademy.dto;

/** Where a lesson sits in the curriculum (breadcrumb). */
public record LessonContextDto(
        Long lessonId,
        String lessonTitle,
        String lessonSummary,
        Long chapterId,
        String chapterTitle,
        Long categoryId,
        String categoryName,
        Long curriculumId,
        String curriculumTitle) {
}
