package com.mathacademy.dto;

import com.mathacademy.enums.ExerciseDifficulty;

import java.util.List;

public record ExerciseForStudentDto(
        Long id,
        Long chapterId,
        String chapterTitle,
        String title,
        String instructions,
        ExerciseDifficulty difficulty,
        List<StudentQuestionDto> questions,
        List<AttemptSummaryDto> attempts) {
}
