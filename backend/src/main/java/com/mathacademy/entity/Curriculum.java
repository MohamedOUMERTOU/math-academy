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

/** Top of the official structure: Curriculum → Category → Chapter → Lesson. Managed by administrators only. */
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

    @OneToMany(mappedBy = "curriculum")
    @OrderBy("position ASC")
    private List<Category> categories = new ArrayList<>();

    public boolean isFree() {
        return price == null || price.signum() == 0;
    }
}
