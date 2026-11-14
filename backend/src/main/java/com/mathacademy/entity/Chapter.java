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
@Table(name = "chapter")
@SQLRestriction("deleted_at IS NULL")
public class Chapter extends SoftDeletable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    /** Display order inside the category (1-based). */
    @Column(nullable = false)
    private Integer position;

    @Column(nullable = false)
    private boolean active = true;

    @OneToMany(mappedBy = "chapter")
    @OrderBy("position ASC")
    private List<Lesson> lessons = new ArrayList<>();
}
