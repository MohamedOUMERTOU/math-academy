package com.mathacademy.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * A mock exam: the student works on paper against the clock, then marks themself with the solution.
 * While it is open the solution of that exam is not served.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "exam_session")
public class ExamSession extends Auditable {

    /** A session without a deadline that was never closed stops hiding the solution after this long. */
    public static final Duration MAX_OPEN = Duration.ofHours(6);

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exam_id", nullable = false)
    private Exam exam;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private UserProfile student;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "deadline_at")
    private Instant deadlineAt;

    @Column(name = "finished_at")
    private Instant finishedAt;

    /** Exam exercise id → points the student gave themself. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, BigDecimal> scores = new LinkedHashMap<>();

    @Column(precision = 8, scale = 2)
    private BigDecimal score;

    @Column(name = "max_score", precision = 8, scale = 2)
    private BigDecimal maxScore;

    /** When the session ends by itself: its deadline, or {@link #MAX_OPEN} after the start. */
    public Instant endsAt() {
        return deadlineAt != null ? deadlineAt : startedAt.plus(MAX_OPEN);
    }

    public boolean isOpen(Instant now) {
        return finishedAt == null && now.isBefore(endsAt());
    }

    /** The moment the student stopped: explicit finish, otherwise the automatic end. */
    public Instant endedAt() {
        return finishedAt != null ? finishedAt : endsAt();
    }
}
