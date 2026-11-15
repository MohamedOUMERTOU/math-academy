package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.util.ArrayList;
import java.util.List;

/** A question asked by a student under a lesson; visible to everyone who can study the lesson. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "lesson_question")
@SQLRestriction("deleted_at IS NULL")
public class LessonQuestion extends SoftDeletable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lesson_id", nullable = false)
    private Lesson lesson;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private UserProfile author;

    /** Markdown with KaTeX formulas. */
    @Column(nullable = false, columnDefinition = "text")
    private String body;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL)
    @OrderBy("createdAt ASC")
    private List<LessonAnswer> answers = new ArrayList<>();

    public boolean answeredByTeacher() {
        return answers.stream().anyMatch(LessonAnswer::isByTeacher);
    }
}
