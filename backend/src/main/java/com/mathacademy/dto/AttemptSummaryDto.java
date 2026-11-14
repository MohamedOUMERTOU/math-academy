package com.mathacademy.dto;

import com.mathacademy.enums.AttemptStatus;

import java.math.BigDecimal;
import java.time.Instant;

public record AttemptSummaryDto(
        Long id,
        String kind,
        Long itemId,
        String itemTitle,
        Long lessonId,
        String lessonTitle,
        int attemptNumber,
        AttemptStatus status,
        BigDecimal score,
        BigDecimal maxScore,
        Integer scorePct,
        Boolean passed,
        Instant submittedAt) {
}
