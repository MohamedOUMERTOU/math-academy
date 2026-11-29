package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

/** A lesson of a course, defined by the administrator. Its teaching material lives in {@link LessonContent} versions. */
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
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String summary;

    /** Display order inside the course (1-based). */
    @Column(nullable = false)
    private Integer position;

    @Column(name = "estimated_minutes", nullable = false)
    private Integer estimatedMinutes = 0;

    @Column(nullable = false)
    private boolean active = true;

    public Chapter getChapter() {
        return course.getChapter();
    }

    public Curriculum getCurriculum() {
        return getChapter().getCurriculum();
    }

    /** Active itself and through all its parents, inside a published curriculum. */
    public boolean isVisibleToStudents() {
        return active && !isDeleted() && course.isActive() && !course.isDeleted() && getChapter().isVisibleToStudents();
    }
}
