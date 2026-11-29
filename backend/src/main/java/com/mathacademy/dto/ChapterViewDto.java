package com.mathacademy.dto;

import java.util.List;

/**
 * A chapter as a student sees it: its courses and lessons, and the chapter's published quizzes, exercises,
 * series, tips and the exam papers that cover it.
 */
public record ChapterViewDto(
        LessonContextDto chapter,
        String description,
        List<CourseNodeDto> courses,
        List<QuizSummaryDto> quizzes,
        List<ExerciseSummaryDto> exercises,
        List<ChapterSeriesDto> series,
        List<ChapterTipDto> tips,
        List<ExamSummaryDto> exams) {
}
