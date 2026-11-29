package com.mathacademy.dto;

import java.util.List;

public record LessonWorkspaceDto(
        LessonContextDto lesson,
        LessonContentDto published,
        LessonContentDto working,
        boolean approvalRequired,
        List<ReviewDto> reviews) {
}
