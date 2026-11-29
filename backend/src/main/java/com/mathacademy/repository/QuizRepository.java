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

    List<Quiz> findByChapterIdOrderByPositionAscIdAsc(Long chapterId);

    List<Quiz> findByChapterIdIn(Collection<Long> chapterIds);

    List<Quiz> findByChapterIdAndStatusOrderByPositionAscIdAsc(Long chapterId, ContentStatus status);

    @Query("select coalesce(max(q.position), 0) from Quiz q where q.chapter.id = :chapterId")
    int maxPosition(@Param("chapterId") Long chapterId);

    Page<Quiz> findByStatus(ContentStatus status, Pageable pageable);

    long countByStatus(ContentStatus status);

    /** Published quizzes of several chapters (progress: what a student must pass). */
    List<Quiz> findByChapterIdInAndStatus(Collection<Long> chapterIds, ContentStatus status);
}
