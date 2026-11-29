package com.mathacademy.dto;

import java.util.List;

public record TeacherDashboardDto(
        int assignedLessons,
        int publishedLessons,
        int draftLessons,
        int pendingLessons,
        int rejectedLessons,
        int emptyLessons,
        long pendingCorrections,
        List<CurriculumSummaryDto> curricula,
        List<AssignedLessonDto> lessons) {
}
