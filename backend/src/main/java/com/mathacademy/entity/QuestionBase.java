package com.mathacademy.entity;

import com.mathacademy.enums.QuestionType;
import jakarta.persistence.Column;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.MappedSuperclass;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.List;

/** Fields shared by exercise and quiz questions; what the graders read. */
@Getter
@Setter
@MappedSuperclass
public abstract class QuestionBase extends Auditable {

    @Column(nullable = false)
    private Integer position;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private QuestionType type;

    /** Markdown with KaTeX formulas. */
    @Column(nullable = false, columnDefinition = "text")
    private String prompt;

    @Column(nullable = false, precision = 6, scale = 2)
    private BigDecimal points;

    @Column(name = "expected_numeric", precision = 20, scale = 8)
    private BigDecimal expectedNumeric;

    @Column(precision = 20, scale = 8)
    private BigDecimal tolerance;

    @Column(name = "expected_expression", length = 500)
    private String expectedExpression;

    @Column(columnDefinition = "text")
    private String explanation;

    public abstract Long getId();

    public abstract List<? extends OptionBase> getOptions();
}
