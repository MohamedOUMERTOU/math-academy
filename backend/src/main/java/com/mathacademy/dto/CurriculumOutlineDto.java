package com.mathacademy.dto;

import java.util.List;

/** Curriculum tree. Public and student views contain only visible elements; the admin view contains all. */
public record CurriculumOutlineDto(
        CurriculumSummaryDto curriculum,
        String description,
        List<CategoryNodeDto> categories,
        long enrolledStudents) {
}
