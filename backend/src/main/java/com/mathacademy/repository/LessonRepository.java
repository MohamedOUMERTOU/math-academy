package com.mathacademy.repository;

import com.mathacademy.entity.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface LessonRepository extends JpaRepository<Lesson, Long> {

    List<Lesson> findByChapterIdOrderByPositionAsc(Long chapterId);

    @Query("select coalesce(max(l.position), 0) from Lesson l where l.chapter.id = :chapterId")
    int maxPosition(@Param("chapterId") Long chapterId);

    /**
     * Lessons a student can study in a curriculum, in reading order: visible through every parent and
     * with published content. Parents are filtered explicitly because soft-delete restrictions do not
     * apply to to-one joins.
     */
    @Query("""
            select l from Lesson l join fetch l.chapter ch join fetch ch.category ca join fetch ca.curriculum cu
            where cu.id = :curriculumId
            and l.active = true and l.deletedAt is null
            and ch.active = true and ch.deletedAt is null
            and ca.active = true and ca.deletedAt is null
            and cu.deletedAt is null and cu.status = com.mathacademy.enums.CurriculumStatus.PUBLISHED
            and exists (select 1 from LessonContent lc where lc.lesson = l
                        and lc.status = com.mathacademy.enums.ContentStatus.PUBLISHED)
            order by ca.position, ch.position, l.position
            """)
    List<Lesson> findAvailableInCurriculum(@Param("curriculumId") Long curriculumId);

    @Query("""
            select count(l) from Lesson l join l.chapter ch join ch.category ca join ca.curriculum cu
            where l.deletedAt is null and ch.deletedAt is null and ca.deletedAt is null and cu.deletedAt is null
            """)
    long countAllLive();

    @Query("""
            select count(l) from Lesson l join l.chapter ch join ch.category ca join ca.curriculum cu
            where l.deletedAt is null and ch.deletedAt is null and ca.deletedAt is null and cu.deletedAt is null
            and not exists (select 1 from TeacherAssignment a where a.lesson = l and a.revokedAt is null)
            """)
    long countUnassigned();
}
