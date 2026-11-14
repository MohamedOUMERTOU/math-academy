package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "category")
@SQLRestriction("deleted_at IS NULL")
public class Category extends SoftDeletable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "curriculum_id", nullable = false)
    private Curriculum curriculum;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(columnDefinition = "text")
    private String description;

    /** Display order inside the curriculum (1-based). */
    @Column(nullable = false)
    private Integer position;

    @Column(nullable = false)
    private boolean active = true;

    @OneToMany(mappedBy = "category")
    @OrderBy("position ASC")
    private List<Chapter> chapters = new ArrayList<>();
}
