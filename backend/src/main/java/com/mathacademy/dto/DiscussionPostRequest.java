package com.mathacademy.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Text of a question or of an answer under a lesson (Markdown with KaTeX formulas). */
public record DiscussionPostRequest(@NotBlank @Size(max = 4000) String body) {
}
