package com.mathacademy.entity;

import com.mathacademy.enums.CurriculumStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

/** A lesson slot defined by the administrator. Its teaching material lives in {@link LessonContent} versions. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "lesson")
@SQLRestriction("deleted_at IS NULL")
public class Lesson extends SoftDeletable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "chapter_id", nullable = false)
    private Chapter chapter;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String summary;

    /** Display order inside the chapter (1-based). */
    @Column(nullable = false)
    private Integer position;

    @Column(name = "estimated_minutes", nullable = false)
    private Integer estimatedMinutes = 0;

    @Column(nullable = false)
    private boolean active = true;

    public Curriculum getCurriculum() {
        return chapter.getCategory().getCurriculum();
    }

    /** Active itself and through all its parents, inside a published curriculum. */
    public boolean isVisibleToStudents() {
        Category category = chapter.getCategory();
        return active && !isDeleted()
                && chapter.isActive() && !chapter.isDeleted()
                && category.isActive() && !category.isDeleted()
                && !category.getCurriculum().isDeleted()
                && category.getCurriculum().getStatus() == CurriculumStatus.PUBLISHED;
    }
}
