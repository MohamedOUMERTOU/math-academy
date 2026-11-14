package com.mathacademy.service;

import com.mathacademy.dto.OptionInput;
import com.mathacademy.dto.QuestionInput;
import com.mathacademy.entity.OptionBase;
import com.mathacademy.entity.QuestionBase;
import com.mathacademy.enums.QuestionType;
import com.mathacademy.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.List;

/** Validation and field copying shared by exercise and quiz authoring. */
@Component
@RequiredArgsConstructor
public class QuestionAuthoring {

    private final AnswerGrader grader;

    /** Rejects questions that could not be graded. {@code allowText}: TEXT questions are for exercises only. */
    public void validate(List<QuestionInput> questions, boolean allowText) {
        for (int i = 0; i < questions.size(); i++) {
            QuestionInput q = questions.get(i);
            String where = "Question " + (i + 1) + " : ";
            List<OptionInput> options = q.options() == null ? List.of() : q.options();
            long correct = options.stream().filter(OptionInput::correct).count();
            switch (q.type()) {
                case MULTIPLE_CHOICE -> {
                    if (options.size() < 2 || correct < 1) {
                        throw BusinessException.badRequest(where + "donnez au moins deux propositions et cochez la (les) bonne(s)");
                    }
                }
                case TRUE_FALSE -> {
                    if (options.size() != 2 || correct != 1) {
                        throw BusinessException.badRequest(where + "une question vrai/faux a deux propositions, dont une correcte");
                    }
                }
                case NUMERIC -> {
                    if (q.expectedNumeric() == null) {
                        throw BusinessException.badRequest(where + "le nombre attendu est obligatoire");
                    }
                }
                case EXPRESSION -> {
                    if (!StringUtils.hasText(q.expectedExpression()) || !grader.isValidExpression(q.expectedExpression())) {
                        throw BusinessException.badRequest(where + "l'expression attendue est absente ou ne peut pas être évaluée");
                    }
                }
                case TEXT -> {
                    if (!allowText) {
                        throw BusinessException.badRequest(where + "les quiz sont notés automatiquement : les questions ouvertes ne sont pas autorisées");
                    }
                }
            }
        }
    }

    /** Copies the common fields; options are added by the caller (their entity type differs). */
    public void applyBase(QuestionBase target, QuestionInput in, int position) {
        target.setPosition(position);
        target.setType(in.type());
        target.setPrompt(in.prompt().trim());
        target.setPoints(in.points());
        boolean numeric = in.type() == QuestionType.NUMERIC;
        target.setExpectedNumeric(numeric ? in.expectedNumeric() : null);
        target.setTolerance(numeric ? in.tolerance() : null);
        target.setExpectedExpression(in.type() == QuestionType.EXPRESSION ? in.expectedExpression().trim() : null);
        target.setExplanation(StringUtils.hasText(in.explanation()) ? in.explanation().trim() : null);
    }

    public void applyOption(OptionBase target, OptionInput in, int position) {
        target.setLabel(in.label().trim());
        target.setCorrect(in.correct());
        target.setPosition(position);
    }
}
