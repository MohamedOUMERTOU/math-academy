package com.mathacademy.dto;

import java.math.BigDecimal;

/** Exercise of a past exam. {@code solution} is null while the student has a mock exam in progress on that paper. */
public record ExamExerciseDto(
        Long id,
        int position,
        String title,
        Long chapterId,
        String chapterTitle,
        BigDecimal points,
        String statement,
        String solution,
        boolean hasSolution) {
}
