package com.mathacademy.dto;

import java.time.Instant;
import java.util.List;

/** A programme assigned to the caller, with the state of every lesson's content, in reading order. */
public record AssignedCurriculumDto(
        CurriculumSummaryDto curriculum,
        Instant assignedAt,
        CurriculumOutlineDto outline,
        List<AssignedLessonDto> lessons) {
}
