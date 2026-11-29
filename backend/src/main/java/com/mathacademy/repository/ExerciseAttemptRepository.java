package com.mathacademy.repository;

import java.util.Collection;
import com.mathacademy.entity.ExerciseAttempt;
import com.mathacademy.enums.AttemptStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ExerciseAttemptRepository extends JpaRepository<ExerciseAttempt, Long> {

    List<ExerciseAttempt> findByExerciseIdAndStudentIdOrderBySubmittedAtDesc(Long exerciseId, Long studentId);

    List<ExerciseAttempt> findTop50ByStudentIdOrderBySubmittedAtDesc(Long studentId);

    long countByExerciseId(Long exerciseId);

    long countByStudentIdAndStatus(Long studentId, AttemptStatus status);

    @Query("select count(distinct a.exercise.id) from ExerciseAttempt a where a.student.id = :studentId")
    long countDistinctExercises(@Param("studentId") Long studentId);

    /** Attempts waiting for manual correction in programmes currently assigned to the teacher (all for null). */
    @Query("""
            select a from ExerciseAttempt a
            where a.status = com.mathacademy.enums.AttemptStatus.SUBMITTED
            and (:teacherId is null or exists (select 1 from TeacherAssignment t where t.curriculum = a.exercise.chapter.semester.curriculum
                 and t.teacher.id = :teacherId and t.revokedAt is null))
            """)
    Page<ExerciseAttempt> findAwaitingCorrection(@Param("teacherId") Long teacherId, Pageable pageable);

    /** A student's attempts at some exercises in one status (progress). */
    List<ExerciseAttempt> findByStudentIdAndExerciseIdInAndStatus(Long studentId, Collection<Long> exerciseIds,
                                                                  AttemptStatus status);

    /** All the attempts of a student in one status, newest first (error notebook). */
    List<ExerciseAttempt> findByStudentIdAndStatusOrderBySubmittedAtDesc(Long studentId, AttemptStatus status);

    /** Every submitted attempt at an exercise, oldest first (statistics for the teacher). */
    List<ExerciseAttempt> findByExerciseIdAndSubmittedAtNotNullOrderBySubmittedAtAsc(Long exerciseId);
}
