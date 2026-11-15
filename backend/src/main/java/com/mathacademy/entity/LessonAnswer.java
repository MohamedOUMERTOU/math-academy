package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

/** A reply to a {@link LessonQuestion}, from the lesson's teacher (or an administrator) or from another student. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "lesson_answer")
@SQLRestriction("deleted_at IS NULL")
public class LessonAnswer extends SoftDeletable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private LessonQuestion question;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private UserProfile author;

    @Column(nullable = false, columnDefinition = "text")
    private String body;

    /** Written by someone who may edit the lesson; such an answer marks the question as answered. */
    @Column(name = "by_teacher", nullable = false)
    private boolean byTeacher;
}
