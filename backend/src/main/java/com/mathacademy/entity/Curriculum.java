package com.mathacademy.entity;

import com.mathacademy.enums.CurriculumStatus;
import com.mathacademy.enums.MathLevel;
import com.mathacademy.enums.Stream;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/** Top of the official structure: Curriculum → Semester → Chapter → Course → Lesson. Managed by administrators only. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "curriculum")
@SQLRestriction("deleted_at IS NULL")
public class Curriculum extends SoftDeletable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, length = 220)
    private String slug;

    @Column(nullable = false, columnDefinition = "text")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MathLevel level;

    /** Filière (Sciences économiques, PC…); null for levels without streams. */
    @Enumerated(EnumType.STRING)
    @Column(length = 40)
    private Stream stream;

    @Column(name = "thumbnail_key", length = 500)
    private String thumbnailKey;

    /** Informational: enrollment always needs admin approval. Null or zero means free. */
    @Column(precision = 10, scale = 2)
    private BigDecimal price;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CurriculumStatus status = CurriculumStatus.DRAFT;

    @Column(nullable = false)
    private boolean featured;

    /** True: the teacher's content waits for an administrator. False: it is published as soon as it is submitted. */
    @Column(name = "content_approval_required", nullable = false)
    private boolean contentApprovalRequired = true;

    /** True: students join in one click. False: an administrator approves each enrollment. */
    @Column(name = "open_enrollment", nullable = false)
    private boolean openEnrollment;

    @OneToMany(mappedBy = "curriculum")
    @OrderBy("number ASC")
    private List<Semester> semesters = new ArrayList<>();

    public boolean isFree() {
        return price == null || price.signum() == 0;
    }
}
