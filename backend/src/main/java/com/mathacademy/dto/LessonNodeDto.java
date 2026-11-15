package com.mathacademy.dto;

import com.mathacademy.enums.LessonState;
import com.mathacademy.enums.ContentStatus;

/**
 * Lesson in a curriculum tree. {@code teacher} and {@code workingStatus} are filled for admins only;
 * {@code available} = has published content; {@code completed} is filled for students only.
 */
public record LessonNodeDto(
        Long id,
        String title,
        String summary,
        int position,
        int estimatedMinutes,
        boolean active,
        TeacherSummaryDto teacher,
        boolean available,
        ContentStatus workingStatus,
        /** Students only: MASTERED counts towards progress. */
        Boolean completed,
        LessonState state) {
}
