package com.mathacademy.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record OptionInput(
        @NotBlank @Size(max = 1000) String label,
        boolean correct) {
}
