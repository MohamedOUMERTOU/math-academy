package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/** Answer to one question. {@link #autoCorrect} is null for TEXT answers until a teacher corrects them. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "exercise_answer")
public class ExerciseAnswer extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_id", nullable = false)
    private ExerciseAttempt attempt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private ExerciseQuestion question;

    @Column(name = "answer_text", columnDefinition = "text")
    private String answerText;

    @Column(name = "answer_numeric", precision = 20, scale = 8)
    private BigDecimal answerNumeric;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "selected_option_ids", columnDefinition = "jsonb")
    private List<Long> selectedOptionIds = new ArrayList<>();

    @Column(name = "auto_correct")
    private Boolean autoCorrect;

    @Column(name = "auto_points", precision = 6, scale = 2)
    private BigDecimal autoPoints;

    @OneToOne(mappedBy = "answer", cascade = CascadeType.ALL, orphanRemoval = true)
    private ExerciseCorrection correction;

    /** Points that count: the teacher's correction when present, otherwise the automatic grade. */
    public BigDecimal effectivePoints() {
        if (correction != null) {
            return correction.getPoints();
        }
        return autoPoints == null ? BigDecimal.ZERO : autoPoints;
    }

    public boolean awaitingCorrection() {
        return autoCorrect == null && correction == null;
    }
}
