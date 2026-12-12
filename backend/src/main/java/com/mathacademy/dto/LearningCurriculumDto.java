package com.mathacademy.dto;

import com.mathacademy.enums.EnrollmentStatus;

import java.util.List;

/** A curriculum as seen by an enrolled student (or its teachers / admins). */
public record LearningCurriculumDto(
        CurriculumOutlineDto outline,
        EnrollmentStatus enrollmentStatus,
        int completedLessons,
        int totalLessons,
        int progressPercent,
        Long nextLessonId,
        /** The student's passed quizzes and exercises, per chapter of the outline. */
        List<ChapterResultDto> chapterResults,
        /** The programme's teacher, or null when none is assigned. */
        TeacherSummaryDto teacher) {
}
