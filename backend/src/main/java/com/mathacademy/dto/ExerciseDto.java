package com.mathacademy.dto;

import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ExerciseDifficulty;

import java.time.Instant;
import java.util.List;

/** Exercise as seen by its teacher or an admin. {@code locked} = has attempts, questions can no longer change. */
public record ExerciseDto(
        Long id,
        Long chapterId,
        String title,
        String instructions,
        ExerciseDifficulty difficulty,
        int position,
        ContentStatus status,
        String reviewComment,
        boolean locked,
        long attemptCount,
        List<QuestionDto> questions,
        Instant updatedAt) {
}
