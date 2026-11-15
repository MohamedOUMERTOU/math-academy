package com.mathacademy.enums;

/**
 * Where a student stands on one lesson. MASTERED counts towards curriculum progress: the lesson's published
 * quizzes and exercises are passed (or, for a lesson without any, the student marked it as read).
 */
public enum LessonState {
    NOT_STARTED, IN_PROGRESS, MASTERED
}
