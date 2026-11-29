package com.mathacademy.dto;

import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ExerciseDifficulty;

import java.time.Instant;

/** A PDF exercise series of a chapter. Status fields are for its teacher and admins. */
public record ChapterSeriesDto(
        Long id,
        Long chapterId,
        int position,
        String title,
        ExerciseDifficulty difficulty,
        String statementFilename,
        Long statementSizeBytes,
        String solutionFilename,
        Long solutionSizeBytes,
        String solutionVideoUrl,
        ContentStatus status,
        String reviewComment,
        Instant updatedAt) {
}
