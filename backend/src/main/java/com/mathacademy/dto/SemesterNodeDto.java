package com.mathacademy.dto;

import java.util.List;

/** A semester of a programme: its chapters and how many contrôles it has (published ones, or all for admins). */
public record SemesterNodeDto(
        Long id,
        int number,
        List<ChapterNodeDto> chapters,
        int controls) {
}
