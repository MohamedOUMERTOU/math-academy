package com.mathacademy.mapper;

import com.mathacademy.dto.EnrollmentDto;
import com.mathacademy.entity.Enrollment;

public final class EnrollmentMapper {

    private EnrollmentMapper() {
    }

    public static EnrollmentDto toDto(Enrollment e, int progressPercent) {
        return new EnrollmentDto(
                e.getId(),
                e.getCurriculum().getId(),
                e.getCurriculum().getTitle(),
                CurriculumMapper.thumbnailUrl(e.getCurriculum()),
                e.getStudent().getId(),
                e.getStudent().getFullName(),
                e.getStudent().getEmail(),
                e.getStatus(),
                progressPercent,
                e.getDecisionNote(),
                e.getCreatedAt(),
                e.getActivatedAt(),
                e.getDecidedAt(),
                e.getCancelledAt(),
                e.getCompletedAt());
    }
}
