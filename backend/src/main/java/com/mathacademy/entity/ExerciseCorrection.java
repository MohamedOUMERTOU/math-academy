package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/** Teacher's manual grade of one answer (TEXT answers, or an override of an automatic grade). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "exercise_correction")
public class ExerciseCorrection extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "answer_id", nullable = false, unique = true)
    private ExerciseAnswer answer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "corrector_id", nullable = false)
    private UserProfile corrector;

    @Column(nullable = false, precision = 6, scale = 2)
    private BigDecimal points;

    @Column(columnDefinition = "text")
    private String comment;
}
