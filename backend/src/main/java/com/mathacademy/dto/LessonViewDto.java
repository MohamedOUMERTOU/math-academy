package com.mathacademy.dto;

import java.time.Instant;
import java.util.List;

public record LessonViewDto(
        LessonContextDto lesson,
        int estimatedMinutes,
        int version,
        String bodyMarkdown,
        Instant publishedAt,
        List<ResourceDto> resources,
        ResourceDto summary,
        ResourceDto mindMap,
        Long previousLessonId,
        String previousLessonTitle,
        Long nextLessonId,
        String nextLessonTitle,
        /** Students: the lesson was marked as read. */
        boolean read,
        /** Students: the lesson counts towards progress (read, and its chapter's quizzes and exercises passed). */
        boolean mastered,
        /** Published quizzes + exercises of the lesson's chapter, and how many of them the student passed. */
        int assessments,
        int passedAssessments) {
}
