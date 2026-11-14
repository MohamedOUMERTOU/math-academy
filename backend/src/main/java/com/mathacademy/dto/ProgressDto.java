package com.mathacademy.dto;

public record ProgressDto(
        Long curriculumId,
        int completedLessons,
        int totalLessons,
        int progressPercent,
        boolean curriculumCompleted) {
}
