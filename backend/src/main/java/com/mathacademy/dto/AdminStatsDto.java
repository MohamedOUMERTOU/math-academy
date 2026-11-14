package com.mathacademy.dto;

import java.util.List;

public record AdminStatsDto(
        long totalStudents,
        long totalTeachers,
        long totalAdmins,
        long totalCurricula,
        long publishedCurricula,
        long totalLessons,
        long unassignedLessons,
        long pendingReviews,
        long totalEnrollments,
        long activeEnrollments,
        long pendingEnrollments,
        long completedEnrollments,
        long pendingRoleRequests,
        List<CurriculumStatDto> topCurricula) {
}
