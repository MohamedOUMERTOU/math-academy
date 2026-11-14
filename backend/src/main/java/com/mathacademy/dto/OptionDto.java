package com.mathacademy.dto;

/** {@code correct} is null in student views until answers may be shown. */
public record OptionDto(Long id, String label, Boolean correct) {
}
