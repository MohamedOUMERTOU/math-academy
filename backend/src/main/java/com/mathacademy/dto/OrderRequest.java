package com.mathacademy.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/** New order of all the children of one parent: every id exactly once. */
public record OrderRequest(@NotEmpty List<@NotNull Long> ids) {
}
