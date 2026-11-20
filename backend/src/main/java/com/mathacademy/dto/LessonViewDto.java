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
        /** Students: the lesson was marked as read. */
        boolean read,
        /** Students: the lesson counts towards progress (its quizzes and exercises are passed, or it has none). */
        boolean mastered,
        /** Published quizzes + exercises of the lesson, and how many of them the student passed. */
        int assessments,
        int passedAssessments,
        /** Exercise series of the published version (statement and solution PDF). */
        List<SeriesDto> series,
        /** Tips of the published version (on the course, a series or an exam paper below). */
        List<LessonTipDto> tips,
        /** Published exam papers covering the lesson's chapter, newest first. */
        List<ExamSummaryDto> exams) {
}
