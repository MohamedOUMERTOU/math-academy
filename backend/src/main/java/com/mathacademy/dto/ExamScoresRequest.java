package com.mathacademy.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.Map;

/** Self-assessment of a finished mock exam: exam exercise id → points obtained. */
public record ExamScoresRequest(@NotNull @Size(max = 30) Map<Long, BigDecimal> scores) {
}
