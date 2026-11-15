package com.mathacademy.dto;

import java.util.List;

public record StudentDashboardDto(
        UserProfileDto profile,
        int activeCurricula,
        int completedCurricula,
        int pendingEnrollments,
        long completedLessons,
        int averageProgress,
        long exercisesAttempted,
        long quizzesTaken,
        int averageQuizScore,
        List<CurriculumProgressDto> enrolled,
        List<CurriculumSummaryDto> recommended,
        List<AttemptSummaryDto> recentResults,
        List<ActivityDto> recentActivities,
        long unreadNotifications,
        long mistakesToReview) {
}
