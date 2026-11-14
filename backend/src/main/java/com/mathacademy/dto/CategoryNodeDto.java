package com.mathacademy.dto;

import java.util.List;

public record CategoryNodeDto(
        Long id,
        String name,
        String description,
        int position,
        boolean active,
        List<ChapterNodeDto> chapters) {
}
