package com.mathacademy.entity;

import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ExamKind;
import com.mathacademy.enums.ExamSession;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Past national (2ème Bac) or regional (1ère Bac) exam of a curriculum, or a contrôle of one of its semesters: the paper as a PDF and its solution
 * (PDF and/or video). Added by a teacher of the curriculum, published after review like other content.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "exam")
@SQLRestriction("deleted_at IS NULL")
public class Exam extends SoftDeletable implements Reviewable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "curriculum_id", nullable = false)
    private Curriculum curriculum;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExamKind kind = ExamKind.NATIONAL;

    /** Semester of a contrôle (kind CONTROL only). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "semester_id")
    private Semester semester;

    /** Contrôle 1 or 2 of its semester (kind CONTROL only). */
    @Column(name = "control_number")
    private Integer controlNumber;

    @Column(nullable = false)
    private Integer year;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExamSession session = ExamSession.NORMAL;

    /** Optional custom title; {@link #getTitle()} builds one from kind, year and session otherwise. */
    @Column(name = "title", length = 200)
    private String customTitle;

    @Column(name = "subject_key", length = 500)
    private String subjectKey;

    @Column(name = "subject_filename", length = 255)
    private String subjectFilename;

    @Column(name = "subject_size_bytes")
    private Long subjectSizeBytes;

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

    /** Official duration of the paper; a mock exam has no countdown without it. */
    @Column(name = "duration_minutes")
    private Integer durationMinutes;

    @OneToMany(mappedBy = "exam", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<ExamExercise> exercises = new ArrayList<>();

    /** Chapters the paper covers: it is listed on the lessons of these chapters. */
    @ManyToMany
    @JoinTable(name = "exam_chapter", joinColumns = @JoinColumn(name = "exam_id"),
            inverseJoinColumns = @JoinColumn(name = "chapter_id"))
    private java.util.Set<Chapter> chapters = new java.util.HashSet<>();

    @Override
    public String getTitle() {
        if (customTitle != null && !customTitle.isBlank()) {
            return customTitle;
        }
        if (kind == ExamKind.CONTROL) {
            return "Contrôle " + controlNumber + " – semestre " + semester.getNumber() + " – " + year;
        }
        return (kind == ExamKind.NATIONAL ? "Examen national " : "Examen régional ") + year
                + (session == ExamSession.NORMAL ? " – session normale" : " – session de rattrapage");
    }
}
