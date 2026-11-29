package com.mathacademy.dto;

import com.mathacademy.enums.CurriculumStatus;
import com.mathacademy.enums.MathLevel;
import com.mathacademy.enums.Stream;

import java.math.BigDecimal;
import java.time.Instant;

public record CurriculumSummaryDto(
        Long id,
        String title,
        String slug,
        String shortDescription,
        MathLevel level,
        Stream stream,
        String thumbnailUrl,
        BigDecimal price,
        boolean free,
        CurriculumStatus status,
        boolean featured,
        boolean contentApprovalRequired,
        boolean openEnrollment,
        int chapterCount,
        int lessonCount,
        Instant createdAt,
        /** The programme's teacher: filled in the administrators' list only. */
        TeacherSummaryDto teacher) {
}
