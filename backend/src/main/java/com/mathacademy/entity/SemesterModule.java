package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.util.ArrayList;
import java.util.List;

/** A module of a semester (e.g. "Analyse", "Algèbre"), holding its chapters. Created by an administrator. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "module")
@SQLRestriction("deleted_at IS NULL")
public class SemesterModule extends SoftDeletable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "semester_id", nullable = false)
    private Semester semester;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    /** Display order inside the semester (1-based). */
    @Column(nullable = false)
    private Integer position;

    @Column(nullable = false)
    private boolean active = true;

    @OneToMany(mappedBy = "module")
    @OrderBy("position ASC")
    private List<Chapter> chapters = new ArrayList<>();
}
