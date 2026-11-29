package com.mathacademy.dto;

/** Where an item sits in its programme. Lesson and course fields are null for chapter items (quiz, series, tip...). */
public record LessonContextDto(
        Long lessonId,
        String lessonTitle,
        String lessonSummary,
        Long courseId,
        String courseTitle,
        Long moduleId,
        String moduleTitle,
        Long chapterId,
        String chapterTitle,
        Long semesterId,
        Integer semesterNumber,
        Long curriculumId,
        String curriculumTitle) {
}
