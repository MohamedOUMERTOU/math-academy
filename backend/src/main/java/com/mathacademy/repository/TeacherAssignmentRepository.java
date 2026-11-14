package com.mathacademy.repository;

import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.TeacherAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TeacherAssignmentRepository extends JpaRepository<TeacherAssignment, Long> {

    Optional<TeacherAssignment> findByLessonIdAndRevokedAtIsNull(Long lessonId);

    boolean existsByLessonIdAndTeacherIdAndRevokedAtIsNull(Long lessonId, Long teacherId);

    long countByTeacherIdAndRevokedAtIsNull(Long teacherId);

    List<TeacherAssignment> findByLessonIdInAndRevokedAtIsNull(Collection<Long> lessonIds);

    /** Current assignments of a teacher on lessons that still exist, in curriculum reading order. */
    @Query("""
            select a from TeacherAssignment a join fetch a.lesson l join fetch l.chapter ch
            join fetch ch.category ca join fetch ca.curriculum cu
            where a.teacher.id = :teacherId and a.revokedAt is null
            and l.deletedAt is null and ch.deletedAt is null and ca.deletedAt is null and cu.deletedAt is null
            order by cu.title, ca.position, ch.position, l.position
            """)
    List<TeacherAssignment> findCurrentByTeacher(@Param("teacherId") Long teacherId);

    @Query("""
            select distinct cu from TeacherAssignment a join a.lesson l join l.chapter ch join ch.category ca join ca.curriculum cu
            where a.teacher.id = :teacherId and a.revokedAt is null
            and l.deletedAt is null and ch.deletedAt is null and ca.deletedAt is null and cu.deletedAt is null
            """)
    List<Curriculum> findCurriculaOfTeacher(@Param("teacherId") Long teacherId);

    @Query("""
            select count(a) > 0 from TeacherAssignment a
            where a.teacher.id = :teacherId and a.revokedAt is null
            and a.lesson.chapter.category.curriculum.id = :curriculumId
            """)
    boolean teachesInCurriculum(@Param("teacherId") Long teacherId, @Param("curriculumId") Long curriculumId);
}
