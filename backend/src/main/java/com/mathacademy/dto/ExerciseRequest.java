package com.mathacademy.dto;

import com.mathacademy.enums.ExerciseDifficulty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ExerciseRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 5000) String instructions,
        @NotNull ExerciseDifficulty difficulty,
        @NotEmpty @Size(max = 50) List<@Valid QuestionInput> questions) {
}
