package com.mathacademy.dto;

import java.util.List;

/** Everything the assigned teacher needs to edit a lesson. */
public record LessonWorkspaceDto(
        LessonContextDto lesson,
        LessonContentDto published,
        LessonContentDto working,
        boolean approvalRequired,
        List<ReviewDto> reviews,
        List<ExerciseDto> exercises,
        List<QuizDto> quizzes,
        /** Published exam papers of the lesson's chapter: tips can be attached to them. */
        List<ExamSummaryDto> exams) {
}
