package com.mathacademy.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;

/** A mock exam of the caller. {@code scores}: exam exercise id → points the student gave themself. */
public record ExamSessionDto(
        Long id,
        Long examId,
        Instant startedAt,
        Instant deadlineAt,
        Instant endedAt,
        boolean open,
        Map<String, BigDecimal> scores,
        BigDecimal score,
        BigDecimal maxScore) {
}
