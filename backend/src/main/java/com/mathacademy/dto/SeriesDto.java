package com.mathacademy.dto;

import com.mathacademy.enums.ExerciseDifficulty;

/** An exercise series: statement PDF and optional solution PDF (files opened through their resource access URL). */
public record SeriesDto(Long id, int position, String title, ExerciseDifficulty difficulty,
                        ResourceDto statement, ResourceDto solution) {
}
