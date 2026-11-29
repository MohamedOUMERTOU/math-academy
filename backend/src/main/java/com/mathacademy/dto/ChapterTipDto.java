package com.mathacademy.dto;

import com.mathacademy.enums.ContentStatus;

import java.time.Instant;

public record ChapterTipDto(
        Long id,
        Long chapterId,
        int position,
        String title,
        String body,
        ContentStatus status,
        String reviewComment,
        Instant updatedAt) {
}
