package com.mathacademy.dto;

import com.mathacademy.enums.ExamKind;
import com.mathacademy.enums.ExamSession;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Exam metadata; the PDF files are uploaded separately. */
public record ExamRequest(
        @NotNull ExamKind kind,
        /** Contrôles only: semester 1 or 2 and contrôle 1 or 2. */
        @Min(1) @Max(2) Integer semesterNumber,
        @Min(1) @Max(2) Integer controlNumber,
        @NotNull @Min(1990) @Max(2100) Integer year,
        @NotNull ExamSession session,
        @Size(max = 200) String title,
        @Size(max = 1000) @Pattern(regexp = "^$|^https?://.+", message = "doit être une URL http(s)") String solutionVideoUrl,
        @Min(10) @Max(600) Integer durationMinutes,
        /** Chapters the paper covers (it is then listed on those chapters). Null keeps them unchanged. */
        @Size(max = 100) List<Long> chapterIds) {
}
