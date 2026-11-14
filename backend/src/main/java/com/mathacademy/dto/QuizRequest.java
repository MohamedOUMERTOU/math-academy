package com.mathacademy.dto;

import com.mathacademy.enums.AnswerVisibility;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record QuizRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 5000) String description,
        @Min(1) @Max(300) Integer timeLimitMinutes,
        @NotNull @Min(1) @Max(20) Integer maxAttempts,
        @NotNull @Min(0) @Max(100) Integer passingScorePct,
        @NotNull AnswerVisibility showAnswers,
        boolean shuffleQuestions,
        @NotEmpty @Size(max = 50) List<@Valid QuestionInput> questions) {
}
