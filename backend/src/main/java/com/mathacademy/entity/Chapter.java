package com.mathacademy.entity;

import com.mathacademy.enums.CurriculumStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.util.ArrayList;
import java.util.List;

/**
 * A chapter of a module of a semester. It holds its courses (each split into lessons) and, for the whole chapter,
 * quizzes, online exercises, PDF exercise series and tips.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "chapter")
@SQLRestriction("deleted_at IS NULL")
public class Chapter extends SoftDeletable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Always the module's semester (kept for simple queries by semester). */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "semester_id", nullable = false)
    private Semester semester;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "module_id", nullable = false)
    private SemesterModule module;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    /** Display order inside the module (1-based). */
    @Column(nullable = false)
    private Integer position;

    @Column(nullable = false)
    private boolean active = true;

    @OneToMany(mappedBy = "chapter")
    @OrderBy("position ASC")
    private List<Course> courses = new ArrayList<>();

    public Curriculum getCurriculum() {
        return semester.getCurriculum();
    }

    /** Active and not deleted, inside a published programme. */
    public boolean isVisibleToStudents() {
        Curriculum curriculum = getCurriculum();
        return active && !isDeleted() && module.isActive() && !module.isDeleted()
                && !curriculum.isDeleted() && curriculum.getStatus() == CurriculumStatus.PUBLISHED;
    }
}
