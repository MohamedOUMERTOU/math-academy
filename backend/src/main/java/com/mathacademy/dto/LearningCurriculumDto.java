package com.mathacademy.dto;

import com.mathacademy.enums.EnrollmentStatus;

/** A curriculum as seen by an enrolled student (or its teachers / admins). */
public record LearningCurriculumDto(
        CurriculumOutlineDto outline,
        EnrollmentStatus enrollmentStatus,
        int completedLessons,
        int totalLessons,
        int progressPercent,
        Long nextLessonId) {
}
