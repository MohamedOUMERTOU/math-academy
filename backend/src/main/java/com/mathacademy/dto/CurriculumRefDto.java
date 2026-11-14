package com.mathacademy.dto;

import com.mathacademy.enums.MathLevel;
import com.mathacademy.enums.Stream;

public record CurriculumRefDto(Long id, String title, MathLevel level, Stream stream) {
}
