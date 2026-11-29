package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import java.util.ArrayList;
import java.util.List;

/** A course of a chapter, split into lessons. Created by an administrator. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "course")
@SQLRestriction("deleted_at IS NULL")
public class Course extends SoftDeletable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "chapter_id", nullable = false)
    private Chapter chapter;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    /** Display order inside the chapter (1-based). */
    @Column(nullable = false)
    private Integer position;

    @Column(nullable = false)
    private boolean active = true;

    @OneToMany(mappedBy = "course")
    @OrderBy("position ASC")
    private List<Lesson> lessons = new ArrayList<>();
}
