package com.mathacademy.entity;

import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ResourceRole;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * One version of a lesson's teaching material (Markdown with KaTeX formulas) and its files.
 * A lesson has at most one PUBLISHED version (what students see) and one working version
 * (DRAFT / PENDING / REJECTED) that the assigned teacher edits.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "lesson_content")
public class LessonContent extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lesson_id", nullable = false)
    private Lesson lesson;

    @Column(nullable = false)
    private Integer version;

    @Column(name = "body_markdown", nullable = false, columnDefinition = "text")
    private String bodyMarkdown = "";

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

    /** Latest rejection comment, shown to the teacher while the version is REJECTED. */
    @Column(name = "review_comment", columnDefinition = "text")
    private String reviewComment;

    @OneToMany(mappedBy = "lessonContent", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC, id ASC")
    private List<Resource> resources = new ArrayList<>();

    /** The summary file of this version, if any. */
    public java.util.Optional<Resource> summary() {
        return resources.stream().filter(r -> r.getRole() == ResourceRole.SUMMARY).findFirst();
    }

    /** The mind map file of this version, if any. */
    public java.util.Optional<Resource> mindMap() {
        return resources.stream().filter(r -> r.getRole() == ResourceRole.MIND_MAP).findFirst();
    }

    public boolean isEditable() {
        return status == ContentStatus.DRAFT || status == ContentStatus.REJECTED;
    }
}
