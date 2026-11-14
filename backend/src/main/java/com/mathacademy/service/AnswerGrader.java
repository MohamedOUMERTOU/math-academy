package com.mathacademy.service;

import com.mathacademy.entity.OptionBase;
import com.mathacademy.entity.QuestionBase;
import com.mathacademy.enums.QuestionType;
import net.objecthunter.exp4j.Expression;
import net.objecthunter.exp4j.ExpressionBuilder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Random;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Automatic grading of every question type except TEXT (manual). Math expressions are compared by numeric
 * equivalence: both are evaluated at random points, so {@code 2(x+1)} and {@code 2x+2} are both accepted.
 */
@Component
public class AnswerGrader {

    /** Grade of one answer. {@code correct} is null when a teacher must correct it (TEXT). */
    public record Grade(Boolean correct, BigDecimal points) {
    }

    private static final Set<String> FUNCTIONS = Set.of("sin", "cos", "tan", "cot", "asin", "acos", "atan", "sinh", "cosh",
            "tanh", "sqrt", "cbrt", "log", "log10", "log2", "log1p", "exp", "expm1", "abs", "signum", "floor", "ceil", "pow");
    private static final Set<String> CONSTANTS = Set.of("pi", "e");
    private static final Pattern WORD = Pattern.compile("[A-Za-z]+");
    private static final int SAMPLES = 12;
    private static final int MIN_VALID_SAMPLES = 5;
    private static final BigDecimal DEFAULT_TOLERANCE = new BigDecimal("0.000001");

    public Grade grade(QuestionBase q, Collection<Long> selectedOptionIds, BigDecimal numeric, String text) {
        if (q.getType() == QuestionType.TEXT) {
            return new Grade(null, null);
        }
        boolean correct = switch (q.getType()) {
            case MULTIPLE_CHOICE, TRUE_FALSE -> {
                Set<Long> expected = q.getOptions().stream().filter(OptionBase::isCorrect).map(OptionBase::getId)
                        .collect(Collectors.toSet());
                yield selectedOptionIds != null && !expected.isEmpty() && expected.equals(new HashSet<>(selectedOptionIds));
            }
            case NUMERIC -> numeric != null && q.getExpectedNumeric() != null
                    && numeric.subtract(q.getExpectedNumeric()).abs()
                    .compareTo(q.getTolerance() == null ? DEFAULT_TOLERANCE : q.getTolerance()) <= 0;
            case EXPRESSION -> equivalent(q.getExpectedExpression(), text);
            case TEXT -> false;
        };
        return new Grade(correct, correct ? q.getPoints() : BigDecimal.ZERO);
    }

    /** True when the expression can be evaluated (used to validate a teacher's expected answer). */
    public boolean isValidExpression(String expression) {
        try {
            Expression e = build(expression, variables(normalize(expression)));
            return e.validate(false).isValid();
        } catch (RuntimeException e) {
            return false;
        }
    }

    boolean equivalent(String expected, String given) {
        if (!StringUtils.hasText(expected) || !StringUtils.hasText(given)) {
            return false;
        }
        try {
            String a = normalize(expected);
            String b = normalize(given);
            Set<String> vars = new HashSet<>(variables(a));
            vars.addAll(variables(b));
            Expression ea = build(a, vars);
            Expression eb = build(b, vars);
            List<String> names = vars.stream().sorted().toList();
            Random random = new Random(42);
            int valid = 0;
            for (int i = 0; i < SAMPLES * 3 && valid < SAMPLES; i++) {
                for (String name : names) {
                    double value = 0.5 + random.nextDouble() * 2.0;
                    ea.setVariable(name, value);
                    eb.setVariable(name, value);
                }
                double va;
                double vb;
                try {
                    va = ea.evaluate();
                    vb = eb.evaluate();
                } catch (ArithmeticException ex) {
                    continue;
                }
                if (!Double.isFinite(va) || !Double.isFinite(vb)) {
                    continue;
                }
                double scale = Math.max(1.0, Math.max(Math.abs(va), Math.abs(vb)));
                if (Math.abs(va - vb) > 1e-6 * scale) {
                    return false;
                }
                valid++;
            }
            return valid >= MIN_VALID_SAMPLES;
        } catch (RuntimeException e) {
            return false;
        }
    }

    /** Unicode operators to ASCII and implicit products between letters ("xy" → "x*y"), keeping function names. */
    static String normalize(String expression) {
        String s = expression.trim()
                .replace('×', '*').replace('·', '*').replace('÷', '/').replace('−', '-')
                .replace("**", "^").replace("π", "(pi)");
        Matcher m = WORD.matcher(s);
        StringBuilder out = new StringBuilder();
        while (m.find()) {
            String word = m.group();
            String lower = word.toLowerCase(Locale.ROOT);
            String replacement = FUNCTIONS.contains(lower) || CONSTANTS.contains(lower) ? lower : String.join("*", word.split(""));
            m.appendReplacement(out, Matcher.quoteReplacement(replacement));
        }
        m.appendTail(out);
        return out.toString();
    }

    private static Set<String> variables(String normalized) {
        Set<String> vars = new HashSet<>();
        Matcher m = WORD.matcher(normalized);
        while (m.find()) {
            String w = m.group();
            if (!FUNCTIONS.contains(w) && !CONSTANTS.contains(w)) {
                vars.add(w);
            }
        }
        return vars;
    }

    private static Expression build(String expression, Set<String> vars) {
        return new ExpressionBuilder(expression).variables(vars).build();
    }
}
