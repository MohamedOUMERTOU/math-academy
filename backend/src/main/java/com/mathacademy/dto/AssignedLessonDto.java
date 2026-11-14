package com.mathacademy.dto;

import com.mathacademy.enums.ContentStatus;

import java.time.Instant;

public record AssignedLessonDto(
        LessonContextDto lesson,
        boolean visibleToStudents,
        Integer publishedVersion,
        Instant publishedAt,
        Integer workingVersion,
        ContentStatus workingStatus,
        Instant assignedAt) {
}
