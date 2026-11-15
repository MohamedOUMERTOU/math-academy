package com.mathacademy.repository;

import java.util.Collection;
import com.mathacademy.entity.Quiz;
import com.mathacademy.enums.ContentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuizRepository extends JpaRepository<Quiz, Long> {

    List<Quiz> findByLessonIdOrderByPositionAscIdAsc(Long lessonId);

    List<Quiz> findByLessonIdAndStatusOrderByPositionAscIdAsc(Long lessonId, ContentStatus status);

    @Query("select coalesce(max(q.position), 0) from Quiz q where q.lesson.id = :lessonId")
    int maxPosition(@Param("lessonId") Long lessonId);

    Page<Quiz> findByStatus(ContentStatus status, Pageable pageable);

    long countByStatus(ContentStatus status);

    /** Published quizzes of several lessons (progress: what a student must pass). */
    List<Quiz> findByLessonIdInAndStatus(Collection<Long> lessonIds, ContentStatus status);
}
