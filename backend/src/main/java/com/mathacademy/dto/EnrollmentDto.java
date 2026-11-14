package com.mathacademy.dto;

import com.mathacademy.enums.EnrollmentStatus;

import java.time.Instant;

public record EnrollmentDto(
        Long id,
        Long curriculumId,
        String curriculumTitle,
        String curriculumThumbnailUrl,
        Long studentId,
        String studentName,
        String studentEmail,
        EnrollmentStatus status,
        int progressPercent,
        String decisionNote,
        Instant createdAt,
        Instant activatedAt,
        Instant decidedAt,
        Instant cancelledAt,
        Instant completedAt) {
}
