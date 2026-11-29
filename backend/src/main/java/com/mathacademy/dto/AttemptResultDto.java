package com.mathacademy.dto;

import com.mathacademy.enums.AttemptStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** Result of an exercise or quiz attempt ({@code kind} = EXERCISE or QUIZ). */
public record AttemptResultDto(
        Long id,
        String kind,
        Long itemId,
        String itemTitle,
        Long chapterId,
        String studentName,
        int attemptNumber,
        AttemptStatus status,
        BigDecimal score,
        BigDecimal maxScore,
        Integer scorePct,
        Boolean passed,
        Instant startedAt,
        Instant submittedAt,
        boolean answersVisible,
        List<AnswerResultDto> answers) {
}
