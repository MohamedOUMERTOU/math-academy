package com.mathacademy.dto;

import java.util.List;

/** A chapter with its courses, and how many quizzes, exercises, series and tips it has. */
public record ChapterNodeDto(
        Long id,
        String title,
        String description,
        int position,
        boolean active,
        List<CourseNodeDto> courses,
        int quizzes,
        int exercises,
        int series,
        int tips) {
}
