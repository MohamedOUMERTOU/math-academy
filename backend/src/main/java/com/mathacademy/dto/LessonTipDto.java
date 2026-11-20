package com.mathacademy.dto;

import com.mathacademy.enums.TipTarget;

/** A tip of a lesson. {@code targetId}: the exercise or exam exercise it is about (null for the course). */
public record LessonTipDto(Long id, TipTarget targetType, Long targetId, String body) {
}
