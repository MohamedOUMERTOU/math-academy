package com.mathacademy.dto;

import com.mathacademy.enums.ReviewDecision;

import java.time.Instant;

/** Decision on a lesson content version, exercise or quiz ({@code kind} = CONTENT, EXERCISE or QUIZ). */
public record ReviewDto(
        Long id,
        String kind,
        Long targetId,
        Integer version,
        String reviewerName,
        ReviewDecision decision,
        String comment,
        boolean automatic,
        Instant createdAt) {
}
