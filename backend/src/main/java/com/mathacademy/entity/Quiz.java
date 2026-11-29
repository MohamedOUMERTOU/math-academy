package com.mathacademy.entity;

import com.mathacademy.enums.AnswerVisibility;
import com.mathacademy.enums.ContentStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Timed, automatically scored quiz of a chapter with a limited number of attempts. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "quiz")
@SQLRestriction("deleted_at IS NULL")
public class Quiz extends SoftDeletable implements Reviewable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "chapter_id", nullable = false)
    private Chapter chapter;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    /** Null = no time limit. */
    @Column(name = "time_limit_minutes")
    private Integer timeLimitMinutes;

    @Column(name = "max_attempts", nullable = false)
    private Integer maxAttempts = 1;

    @Column(name = "passing_score_pct", nullable = false)
    private Integer passingScorePct = 50;

    @Enumerated(EnumType.STRING)
    @Column(name = "show_answers", nullable = false, length = 20)
    private AnswerVisibility showAnswers = AnswerVisibility.AFTER_SUBMIT;

    @Column(name = "shuffle_questions", nullable = false)
    private boolean shuffleQuestions;

    @Column(nullable = false)
    private Integer position = 1;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ContentStatus status = ContentStatus.DRAFT;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id", nullable = false)
    private UserProfile author;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "published_at")
    private Instant publishedAt;

    @Column(name = "review_comment", columnDefinition = "text")
    private String reviewComment;

    @OneToMany(mappedBy = "quiz", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<QuizQuestion> questions = new ArrayList<>();
}
