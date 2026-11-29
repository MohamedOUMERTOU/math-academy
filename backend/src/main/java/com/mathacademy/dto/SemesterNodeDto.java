package com.mathacademy.dto;

import java.util.List;

/** A semester of a programme: its modules (each with its chapters) and how many contrôles it has. */
public record SemesterNodeDto(
        Long id,
        int number,
        List<ModuleNodeDto> modules,
        int controls) {
}
