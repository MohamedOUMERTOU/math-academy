package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

/**
 * Half of a programme's school year. Every programme has exactly two, created with it. A semester holds its
 * modules (each with its chapters) and the contrôles (exam papers of kind CONTROL).
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "semester")
public class Semester extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "curriculum_id", nullable = false)
    private Curriculum curriculum;

    /** 1 or 2. */
    @Column(nullable = false)
    private Integer number;

    @OneToMany(mappedBy = "semester")
    @OrderBy("position ASC")
    private List<SemesterModule> modules = new ArrayList<>();

    /** Chapters of every module, in reading order. */
    public List<Chapter> chapters() {
        return modules.stream().flatMap(m -> m.getChapters().stream()).toList();
    }
}
