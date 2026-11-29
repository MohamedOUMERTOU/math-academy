package com.mathacademy.dto;

import com.mathacademy.enums.ExamKind;
import com.mathacademy.enums.ExamSession;

/** Published exam in a curriculum's list. The files themselves need an enrollment ({@code /api/learning/exams}). */
public record ExamSummaryDto(
        Long id,
        ExamKind kind,
        Integer semesterNumber,
        Integer controlNumber,
        int year,
        ExamSession session,
        String title,
        boolean hasSubject,
        boolean hasSolution,
        boolean hasSolutionVideo,
        Long subjectSizeBytes,
        Long solutionSizeBytes,
        Integer durationMinutes,
        int exerciseCount) {
}
