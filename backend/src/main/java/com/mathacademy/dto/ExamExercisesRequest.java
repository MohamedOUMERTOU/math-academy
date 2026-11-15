package com.mathacademy.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Replaces all the exercises of an exam, in order. */
public record ExamExercisesRequest(@NotNull @Size(max = 30) List<@Valid ExamExerciseInput> exercises) {
}
