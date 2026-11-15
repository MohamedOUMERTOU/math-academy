package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/**
 * One exercise of a past exam, tagged with the chapter it revises so students can practise "all the limits
 * exercises of past exams". Statement and solution are optional Markdown: without them the student reads the PDF.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "exam_exercise")
public class ExamExercise extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exam_id", nullable = false)
    private Exam exam;

    @Column(nullable = false)
    private Integer position;

    @Column(nullable = false, length = 200)
    private String title;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "chapter_id")
    private Chapter chapter;

    /** Points of the exercise in the official marking scheme. */
    @Column(precision = 6, scale = 2)
    private BigDecimal points;

    @Column(columnDefinition = "text")
    private String statement;

    @Column(columnDefinition = "text")
    private String solution;
}
