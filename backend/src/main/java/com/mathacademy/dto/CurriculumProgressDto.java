package com.mathacademy.dto;

import com.mathacademy.enums.EnrollmentStatus;

public record CurriculumProgressDto(
        Long enrollmentId,
        Long curriculumId,
        String title,
        String thumbnailUrl,
        EnrollmentStatus status,
        int completedLessons,
        int totalLessons,
        int progressPercent,
        Long nextLessonId,
        String nextLessonTitle) {
}
