package com.mathacademy.dto;

import java.util.List;

/** A module of a semester with its chapters. */
public record ModuleNodeDto(
        Long id,
        String title,
        String description,
        int position,
        boolean active,
        List<ChapterNodeDto> chapters) {
}
