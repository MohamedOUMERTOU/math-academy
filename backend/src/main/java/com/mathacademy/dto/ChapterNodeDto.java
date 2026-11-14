package com.mathacademy.dto;

import java.util.List;

public record ChapterNodeDto(
        Long id,
        String title,
        String description,
        int position,
        boolean active,
        List<LessonNodeDto> lessons) {
}
