package com.mathacademy.mapper;

import com.mathacademy.dto.OptionDto;
import com.mathacademy.dto.QuestionDto;
import com.mathacademy.dto.StudentQuestionDto;
import com.mathacademy.entity.ExerciseQuestion;
import com.mathacademy.entity.OptionBase;
import com.mathacademy.entity.QuestionBase;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

public final class QuestionMapper {

    private QuestionMapper() {
    }

    /** Full question, expected answers included (authoring and corrections only). */
    public static QuestionDto toDto(QuestionBase q) {
        return new QuestionDto(q.getId(), q.getPosition(), q.getType(), q.getPrompt(), q.getPoints(),
                q.getExpectedNumeric(), q.getTolerance(), expectedText(q), q.getExpectedExpression(), q.getExplanation(),
                hint(q), options(q, true));
    }

    /** Question as shown to a student before answering: no correct flags, no expected values. */
    public static StudentQuestionDto toStudent(QuestionBase q) {
        return new StudentQuestionDto(q.getId(), q.getPosition(), q.getType(), q.getPrompt(), q.getPoints(), hint(q),
                options(q, false));
    }

    public static List<OptionDto> options(QuestionBase q, boolean showCorrect) {
        return q.getOptions().stream().map(o -> toOption(o, showCorrect)).toList();
    }

    /** Human-readable expected answer shown in corrections. */
    public static String expectedAnswer(QuestionBase q) {
        return switch (q.getType()) {
            case MULTIPLE_CHOICE, TRUE_FALSE -> q.getOptions().stream().filter(OptionBase::isCorrect)
                    .map(OptionBase::getLabel).collect(Collectors.joining("; "));
            case NUMERIC -> q.getExpectedNumeric() == null ? null : plain(q.getExpectedNumeric())
                    + (q.getTolerance() == null || q.getTolerance().signum() == 0 ? "" : " ± " + plain(q.getTolerance()));
            case EXPRESSION -> q.getExpectedExpression();
            case TEXT -> expectedText(q);
        };
    }

    private static OptionDto toOption(OptionBase o, boolean showCorrect) {
        return new OptionDto(o.getId(), o.getLabel(), showCorrect ? o.isCorrect() : null);
    }

    private static String expectedText(QuestionBase q) {
        return q instanceof ExerciseQuestion eq ? eq.getExpectedText() : null;
    }

    public static String hint(QuestionBase q) {
        return q instanceof ExerciseQuestion eq ? eq.getHint() : null;
    }

    private static String plain(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }
}
