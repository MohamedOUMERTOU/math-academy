package com.mathacademy.dto;

/** An exam exercise in the "revise by chapter" list, with the paper it comes from. */
public record ExamRevisionItemDto(Long examId, String examTitle, int year, ExamExerciseDto exercise) {
}
