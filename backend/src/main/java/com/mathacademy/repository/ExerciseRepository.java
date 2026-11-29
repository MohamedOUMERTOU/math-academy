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

    List<Exercise> findByChapterIdOrderByPositionAscIdAsc(Long chapterId);

    List<Exercise> findByChapterIdIn(Collection<Long> chapterIds);

    List<Exercise> findByChapterIdAndStatusOrderByPositionAscIdAsc(Long chapterId, ContentStatus status);

    @Query("select coalesce(max(e.position), 0) from Exercise e where e.chapter.id = :chapterId")
    int maxPosition(@Param("chapterId") Long chapterId);

    Page<Exercise> findByStatus(ContentStatus status, Pageable pageable);

    long countByStatus(ContentStatus status);

    /** Published exercises of several chapters (progress: what a student must pass). */
    List<Exercise> findByChapterIdInAndStatus(Collection<Long> chapterIds, ContentStatus status);
}
