package com.mathacademy.entity;

import com.mathacademy.enums.ExerciseDifficulty;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * An exercise series of a lesson content version: a statement PDF and an optional solution PDF.
 * Both files are resources of the same version, so they are validated, copied and cleaned up with it.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "lesson_series")
public class LessonSeries {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lesson_content_id", nullable = false)
    private LessonContent lessonContent;

    @Column(nullable = false)
    private Integer position;

    @Column(nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExerciseDifficulty difficulty = ExerciseDifficulty.MEDIUM;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "statement_resource_id")
    private Resource statement;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "solution_resource_id")
    private Resource solution;
}
