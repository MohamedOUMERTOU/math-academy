package com.mathacademy.service;

import com.mathacademy.entity.QuizOption;
import com.mathacademy.entity.QuizQuestion;
import com.mathacademy.enums.QuestionType;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AnswerGraderTest {

    private final AnswerGrader grader = new AnswerGrader();

    private static QuizQuestion question(QuestionType type) {
        QuizQuestion q = new QuizQuestion();
        q.setType(type);
        q.setPoints(new BigDecimal("2"));
        return q;
    }

    private static QuizOption option(long id, boolean correct) {
        QuizOption o = new QuizOption();
        o.setId(id);
        o.setCorrect(correct);
        o.setLabel("option " + id);
        return o;
    }

    @Test
    void equivalentExpressionsAreAccepted() {
        assertThat(grader.equivalent("2x+2", "2(x+1)")).isTrue();
        assertThat(grader.equivalent("(x+1)^2", "x^2 + 2x + 1")).isTrue();
        assertThat(grader.equivalent("x*y", "yx")).isTrue();
        assertThat(grader.equivalent("sin(x)^2 + cos(x)^2", "1")).isTrue();
        assertThat(grader.equivalent("2*pi*r", "2πr")).isTrue();
    }

    @Test
    void differentOrInvalidExpressionsAreRejected() {
        assertThat(grader.equivalent("2x+2", "2x+1")).isFalse();
        assertThat(grader.equivalent("x^2", "x^3")).isFalse();
        assertThat(grader.equivalent("x+1", "x+")).isFalse();
        assertThat(grader.equivalent("x+1", "")).isFalse();
    }

    @Test
    void multipleChoiceNeedsExactlyTheCorrectOptions() {
        QuizQuestion q = question(QuestionType.MULTIPLE_CHOICE);
        q.getOptions().addAll(List.of(option(1, true), option(2, true), option(3, false)));

        assertThat(grader.grade(q, List.of(1L, 2L), null, null).correct()).isTrue();
        assertThat(grader.grade(q, List.of(1L, 2L), null, null).points()).isEqualByComparingTo("2");
        assertThat(grader.grade(q, List.of(1L), null, null).correct()).isFalse();
        assertThat(grader.grade(q, List.of(1L, 2L, 3L), null, null).points()).isEqualByComparingTo("0");
    }

    @Test
    void numericAnswersUseTheTolerance() {
        QuizQuestion q = question(QuestionType.NUMERIC);
        q.setExpectedNumeric(new BigDecimal("3.14"));
        q.setTolerance(new BigDecimal("0.01"));

        assertThat(grader.grade(q, null, new BigDecimal("3.141"), null).correct()).isTrue();
        assertThat(grader.grade(q, null, new BigDecimal("3.2"), null).correct()).isFalse();
        assertThat(grader.grade(q, null, null, null).correct()).isFalse();
    }

    @Test
    void textAnswersWaitForTheTeacher() {
        AnswerGrader.Grade grade = grader.grade(question(QuestionType.TEXT), null, null, "my proof");
        assertThat(grade.correct()).isNull();
        assertThat(grade.points()).isNull();
    }

    @Test
    void teacherExpressionsAreValidated() {
        assertThat(grader.isValidExpression("3x^2 + 2")).isTrue();
        assertThat(grader.isValidExpression("3x^^2")).isFalse();
    }
}
