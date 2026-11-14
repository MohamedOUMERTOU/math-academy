package com.mathacademy.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Markdown body with KaTeX formulas ($...$, $$...$$). */
public record ContentDraftRequest(@NotNull @Size(max = 200000) String bodyMarkdown) {
}
