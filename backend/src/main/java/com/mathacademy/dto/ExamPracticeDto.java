package com.mathacademy.dto;

import com.mathacademy.enums.ExamKind;
import com.mathacademy.enums.ExamSession;

import java.time.Instant;
import java.util.List;

/**
 * A published exam as a student practises it: its exercises, the mock exam in progress ({@code current}) and the
 * finished ones, newest first. {@code solutionsVisible} is false while a mock exam is in progress.
 */
public record ExamPracticeDto(
        Long id,
        Long curriculumId,
        String curriculumTitle,
        ExamKind kind,
        int year,
        ExamSession session,
        String title,
        Integer durationMinutes,
        boolean hasSubject,
        Long subjectSizeBytes,
        boolean hasSolution,
        Long solutionSizeBytes,
        boolean hasSolutionVideo,
        boolean solutionsVisible,
        Instant serverTime,
        List<ExamExerciseDto> exercises,
        ExamSessionDto current,
        List<ExamSessionDto> history) {
}
