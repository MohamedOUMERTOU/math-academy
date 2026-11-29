package com.mathacademy.dto;

public record ProgressDto(
        Long curriculumId,
        int completedLessons,
        int totalLessons,
        int progressPercent,
        boolean curriculumCompleted,
        /** The lesson just read is mastered (false: its chapter's quizzes or exercises still have to be passed). */
        boolean lessonMastered) {
}
