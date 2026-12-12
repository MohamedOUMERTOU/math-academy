package com.mathacademy.dto;

/** A student's results in one chapter: how many of its published quizzes and exercises are passed. */
public record ChapterResultDto(Long chapterId, int quizzesPassed, int exercisesPassed) {
}
