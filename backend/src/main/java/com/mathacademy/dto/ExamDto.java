package com.mathacademy.dto;

import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ExamKind;
import com.mathacademy.enums.ExamSession;

import java.time.Instant;
import java.util.List;

/** Exam as seen by teachers and administrators (all statuses). */
public record ExamDto(
        Long id,
        Long curriculumId,
        String curriculumTitle,
        ExamKind kind,
        Long semesterId,
        Integer semesterNumber,
        Integer controlNumber,
        int year,
        ExamSession session,
        String title,
        String customTitle,
        String subjectFilename,
        Long subjectSizeBytes,
        String solutionFilename,
        Long solutionSizeBytes,
        String solutionVideoUrl,
        ContentStatus status,
        String reviewComment,
        String authorName,
        Instant updatedAt,
        Integer durationMinutes,
        List<ExamExerciseDto> exercises,
        List<Long> chapterIds) {
}
