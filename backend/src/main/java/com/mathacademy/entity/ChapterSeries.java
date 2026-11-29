package com.mathacademy.entity;

import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ExerciseDifficulty;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.time.Instant;

/**
 * A series of exercises of a chapter: the statement as a PDF and its solution (PDF and/or video).
 * Written by the programme's teacher, published after review like the other content.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "chapter_series")
@SQLRestriction("deleted_at IS NULL")
public class ChapterSeries extends SoftDeletable implements Reviewable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "chapter_id", nullable = false)
    private Chapter chapter;

    @Column(nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExerciseDifficulty difficulty = ExerciseDifficulty.MEDIUM;

    @Column(nullable = false)
    private Integer position = 1;

    @Column(name = "statement_key", length = 500)
    private String statementKey;

    @Column(name = "statement_filename", length = 255)
    private String statementFilename;

    @Column(name = "statement_size_bytes")
    private Long statementSizeBytes;

    @Column(name = "solution_key", length = 500)
    private String solutionKey;

    @Column(name = "solution_filename", length = 255)
    private String solutionFilename;

    @Column(name = "solution_size_bytes")
    private Long solutionSizeBytes;

    @Column(name = "solution_video_url", length = 1000)
    private String solutionVideoUrl;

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
}
