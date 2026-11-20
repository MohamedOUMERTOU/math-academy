package com.mathacademy.entity;

import com.mathacademy.enums.TipTarget;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A tip ("astuce") of a lesson content version, about the course, an exercise series or an exam exercise. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "lesson_tip")
public class LessonTip {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lesson_content_id", nullable = false)
    private LessonContent lessonContent;

    @Column(nullable = false)
    private Integer position;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_type", nullable = false, length = 20)
    private TipTarget targetType = TipTarget.COURSE;

    /** Exercise or exam exercise id; null for a tip on the course. */
    @Column(name = "target_id")
    private Long targetId;

    @Column(nullable = false, columnDefinition = "text")
    private String body;

    public LessonTip copyTo(LessonContent target) {
        LessonTip copy = new LessonTip();
        copy.setLessonContent(target);
        copy.setPosition(position);
        copy.setTargetType(targetType);
        copy.setTargetId(targetId);
        copy.setBody(body);
        return copy;
    }
}
