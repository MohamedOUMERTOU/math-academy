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

    Optional<TeacherAssignment> findByCurriculumIdAndRevokedAtIsNull(Long curriculumId);

    long countByTeacherIdAndRevokedAtIsNull(Long teacherId);

    List<TeacherAssignment> findByCurriculumIdInAndRevokedAtIsNull(Collection<Long> curriculumIds);

    /** Current assignments of a teacher on programmes that still exist, by title. */
    @Query("""
            select a from TeacherAssignment a join fetch a.curriculum cu
            where a.teacher.id = :teacherId and a.revokedAt is null and cu.deletedAt is null
            order by cu.title
            """)
    List<TeacherAssignment> findCurrentByTeacher(@Param("teacherId") Long teacherId);

    @Query("""
            select cu from TeacherAssignment a join a.curriculum cu
            where a.teacher.id = :teacherId and a.revokedAt is null and cu.deletedAt is null
            """)
    List<Curriculum> findCurriculaOfTeacher(@Param("teacherId") Long teacherId);

    @Query("""
            select count(a) > 0 from TeacherAssignment a
            where a.teacher.id = :teacherId and a.revokedAt is null and a.curriculum.id = :curriculumId
            """)
    boolean teachesInCurriculum(@Param("teacherId") Long teacherId, @Param("curriculumId") Long curriculumId);
}
