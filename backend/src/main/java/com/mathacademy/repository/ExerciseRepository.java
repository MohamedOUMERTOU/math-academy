package com.mathacademy.repository;

import java.util.Collection;
import com.mathacademy.entity.Exercise;
import com.mathacademy.enums.ContentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ExerciseRepository extends JpaRepository<Exercise, Long> {

    List<Exercise> findByLessonIdOrderByPositionAscIdAsc(Long lessonId);

    List<Exercise> findByLessonIdAndStatusOrderByPositionAscIdAsc(Long lessonId, ContentStatus status);

    @Query("select coalesce(max(e.position), 0) from Exercise e where e.lesson.id = :lessonId")
    int maxPosition(@Param("lessonId") Long lessonId);

    Page<Exercise> findByStatus(ContentStatus status, Pageable pageable);

    long countByStatus(ContentStatus status);

    /** Published exercises of several lessons (progress: what a student must pass). */
    List<Exercise> findByLessonIdInAndStatus(Collection<Long> lessonIds, ContentStatus status);
}
