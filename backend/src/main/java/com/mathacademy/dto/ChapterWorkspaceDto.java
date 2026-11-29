package com.mathacademy.dto;

import java.util.List;

/** Everything the programme's teacher writes for one chapter, with the state of each item. */
public record ChapterWorkspaceDto(
        LessonContextDto chapter,
        String description,
        List<AssignedLessonDto> lessons,
        List<QuizDto> quizzes,
        List<ExerciseDto> exercises,
        List<ChapterSeriesDto> series,
        List<ChapterTipDto> tips,
        boolean approvalRequired) {
}
