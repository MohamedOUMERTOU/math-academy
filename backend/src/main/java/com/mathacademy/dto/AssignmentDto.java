package com.mathacademy.dto;

import java.time.Instant;

public record AssignmentDto(Long lessonId, TeacherSummaryDto teacher, Instant assignedAt) {
}
