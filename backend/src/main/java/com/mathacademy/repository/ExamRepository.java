package com.mathacademy.repository;

import com.mathacademy.entity.Exam;
import com.mathacademy.enums.ContentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ExamRepository extends JpaRepository<Exam, Long> {

    List<Exam> findByCurriculumIdAndStatusOrderByYearDescSessionAsc(Long curriculumId, ContentStatus status);

    List<Exam> findByCurriculumIdInOrderByYearDescSessionAsc(Collection<Long> curriculumIds);

    List<Exam> findAllByOrderByYearDescSessionAsc();

    Page<Exam> findByStatus(ContentStatus status, Pageable pageable);

    long countByStatus(ContentStatus status);

    long countByCurriculumIdAndStatus(Long curriculumId, ContentStatus status);

    /** Contrôles of some semesters (all statuses). */
    List<Exam> findBySemesterIdIn(Collection<Long> semesterIds);

    List<Exam> findBySemesterIdAndStatusOrderByYearDescControlNumberAsc(Long semesterId, ContentStatus status);
}
