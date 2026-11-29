package com.mathacademy.entity;

import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ExerciseDifficulty;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** Practice exercise of a chapter. Unlimited attempts; TEXT answers are corrected by the teacher. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "exercise")
@SQLRestriction("deleted_at IS NULL")
public class Exercise extends SoftDeletable implements Reviewable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "chapter_id", nullable = false)
    private Chapter chapter;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String instructions;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExerciseDifficulty difficulty = ExerciseDifficulty.MEDIUM;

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

    @OneToMany(mappedBy = "exercise", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<ExerciseQuestion> questions = new ArrayList<>();
}
