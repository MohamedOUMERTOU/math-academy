package com.mathacademy.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record SubmitAnswersRequest(@NotNull @Size(max = 50) List<@Valid AnswerInput> answers) {
}
