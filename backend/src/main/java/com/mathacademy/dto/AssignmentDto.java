package com.mathacademy.dto;

import java.time.Instant;

public record AssignmentDto(Long curriculumId, TeacherSummaryDto teacher, Instant assignedAt) {
}
