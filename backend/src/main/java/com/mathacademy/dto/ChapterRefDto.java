package com.mathacademy.dto;

/** A chapter in a picker (exam papers: chapters they cover). */
public record ChapterRefDto(Long id, String title, int semesterNumber) {
}
