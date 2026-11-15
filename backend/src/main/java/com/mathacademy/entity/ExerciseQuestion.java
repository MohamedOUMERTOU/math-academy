package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "exercise_question")
public class ExerciseQuestion extends QuestionBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id", nullable = false)
    private Exercise exercise;

    /** Model answer of a TEXT question, shown to the student after correction. */
    @Column(name = "expected_text", columnDefinition = "text")
    private String expectedText;

    /** Help shown on request while the student answers; it does not give the answer away. */
    @Column(columnDefinition = "text")
    private String hint;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<ExerciseOption> options = new ArrayList<>();
}
