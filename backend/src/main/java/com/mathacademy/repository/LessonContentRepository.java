package com.mathacademy.repository;

import com.mathacademy.entity.LessonContent;
import com.mathacademy.enums.ContentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface LessonContentRepository extends JpaRepository<LessonContent, Long> {

    Optional<LessonContent> findByLessonIdAndStatus(Long lessonId, ContentStatus status);

    Optional<LessonContent> findFirstByLessonIdAndStatusIn(Long lessonId, Collection<ContentStatus> statuses);

    List<LessonContent> findByLessonIdOrderByVersionDesc(Long lessonId);

    List<LessonContent> findByLessonIdInAndStatusIn(Collection<Long> lessonIds, Collection<ContentStatus> statuses);

    @Query("select coalesce(max(c.version), 0) from LessonContent c where c.lesson.id = :lessonId")
    int maxVersion(@Param("lessonId") Long lessonId);

    Page<LessonContent> findByStatus(ContentStatus status, Pageable pageable);

    long countByStatus(ContentStatus status);
}
