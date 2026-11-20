package com.mathacademy.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** The full, ordered list of tips of the lesson's working version (replaces the previous list). */
public record TipsRequest(@NotNull @Size(max = 40) List<@Valid @NotNull TipInput> tips) {
}
