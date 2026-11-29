package com.mathacademy.dto;

import com.mathacademy.enums.ExerciseDifficulty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SeriesRequest(
        @NotBlank @Size(max = 200) String title,
        @NotNull ExerciseDifficulty difficulty,
        @Size(max = 1000) @Pattern(regexp = "^$|^https?://.+", message = "doit être une URL http(s)") String solutionVideoUrl) {
}
