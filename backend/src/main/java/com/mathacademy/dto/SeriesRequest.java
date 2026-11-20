package com.mathacademy.dto;

import com.mathacademy.enums.ExerciseDifficulty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Title and difficulty of a series (its PDF files are uploaded separately). */
public record SeriesRequest(@NotBlank @Size(max = 200) String title, @NotNull ExerciseDifficulty difficulty) {
}
