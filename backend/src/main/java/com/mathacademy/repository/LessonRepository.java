package com.mathacademy.repository;

import com.mathacademy.entity.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface LessonRepository extends JpaRepository<Lesson, Long> {

    List<Lesson> findByCourseIdOrderByPositionAsc(Long courseId);

    @Query("select coalesce(max(l.position), 0) from Lesson l where l.course.id = :courseId")
    int maxPosition(@Param("courseId") Long courseId);

    /**
     * Lessons a student can study in a curriculum, in reading order: visible through every parent and
     * with published content. Parents are filtered explicitly because soft-delete restrictions do not
     * apply to to-one joins.
     */
    @Query("""
            select l from Lesson l join fetch l.course co join fetch co.chapter ch join fetch ch.semester s
            join fetch s.curriculum cu join ch.module m
            where cu.id = :curriculumId
            and l.active = true and l.deletedAt is null
            and co.active = true and co.deletedAt is null
            and ch.active = true and ch.deletedAt is null
            and m.active = true and m.deletedAt is null
            and cu.deletedAt is null and cu.status = com.mathacademy.enums.CurriculumStatus.PUBLISHED
            and exists (select 1 from LessonContent lc where lc.lesson = l
                        and lc.status = com.mathacademy.enums.ContentStatus.PUBLISHED)
            order by s.number, m.position, ch.position, co.position, l.position
            """)
    List<Lesson> findAvailableInCurriculum(@Param("curriculumId") Long curriculumId);

    @Query("""
            select count(l) from Lesson l join l.course co join co.chapter ch join ch.semester s join s.curriculum cu
            where l.deletedAt is null and co.deletedAt is null and ch.deletedAt is null and cu.deletedAt is null
            """)
    long countAllLive();

    @Query("""
            select count(l) from Lesson l join l.course co join co.chapter ch join ch.semester s join s.curriculum cu
            where l.deletedAt is null and co.deletedAt is null and ch.deletedAt is null and cu.deletedAt is null
            and not exists (select 1 from TeacherAssignment a where a.curriculum = cu and a.revokedAt is null)
            """)
    long countUnassigned();

    /** Live lessons of the programmes currently assigned to a teacher. */
    @Query("""
            select count(l) from Lesson l join l.course co join co.chapter ch join ch.semester s join s.curriculum cu
            where l.deletedAt is null and co.deletedAt is null and ch.deletedAt is null and cu.deletedAt is null
            and exists (select 1 from TeacherAssignment a where a.curriculum = cu and a.teacher.id = :teacherId and a.revokedAt is null)
            """)
    long countTaughtBy(@org.springframework.data.repository.query.Param("teacherId") Long teacherId);
}
