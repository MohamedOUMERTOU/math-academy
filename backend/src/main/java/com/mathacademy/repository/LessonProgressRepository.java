package com.mathacademy.repository;

import com.mathacademy.entity.LessonProgress;
import com.mathacademy.enums.ProgressStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface LessonProgressRepository extends JpaRepository<LessonProgress, Long> {

    Optional<LessonProgress> findByStudentIdAndLessonId(Long studentId, Long lessonId);

    @Query("""
            select p.lesson.id from LessonProgress p
            where p.student.id = :studentId and p.status = :status and p.lesson.id in :lessonIds
            """)
    Set<Long> findLessonIds(@Param("studentId") Long studentId, @Param("status") ProgressStatus status,
                            @Param("lessonIds") Collection<Long> lessonIds);

    long countByStudentIdAndStatus(Long studentId, ProgressStatus status);

    List<LessonProgress> findTop10ByStudentIdAndLastAccessedAtNotNullOrderByLastAccessedAtDesc(Long studentId);
}
