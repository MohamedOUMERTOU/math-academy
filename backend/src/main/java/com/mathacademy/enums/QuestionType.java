package com.mathacademy.enums;

/** TEXT answers are corrected by the teacher (exercises only); every other type is graded automatically. */
public enum QuestionType {
    MULTIPLE_CHOICE, TRUE_FALSE, NUMERIC, TEXT, EXPRESSION;

    public boolean hasOptions() {
        return this == MULTIPLE_CHOICE || this == TRUE_FALSE;
    }
}
