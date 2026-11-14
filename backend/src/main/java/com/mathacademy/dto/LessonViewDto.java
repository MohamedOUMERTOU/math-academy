package com.mathacademy.dto;

import java.time.Instant;
import java.util.List;

/** Published content of a lesson for studying, with its exercises, quizzes and reading-order navigation. */
public record LessonViewDto(
        LessonContextDto lesson,
        int estimatedMinutes,
        int version,
        String bodyMarkdown,
        Instant publishedAt,
        List<ResourceDto> resources,
        List<ExerciseSummaryDto> exercises,
        List<QuizSummaryDto> quizzes,
        Long previousLessonId,
        String previousLessonTitle,
        Long nextLessonId,
        String nextLessonTitle,
        boolean completed) {
}
