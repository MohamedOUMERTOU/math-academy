package com.mathacademy.repository;

import com.mathacademy.entity.Chapter;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ChapterRepository extends JpaRepository<Chapter, Long> {

    List<Chapter> findByModuleIdOrderByPositionAsc(Long moduleId);

    /** Chapters of a curriculum in reading order. */
    @Query("""
            select c from Chapter c join fetch c.semester s join c.module m
            where s.curriculum.id = :curriculumId and m.deletedAt is null
            order by s.number, m.position, c.position
            """)
    List<Chapter> findByCurriculum(@Param("curriculumId") Long curriculumId);

    @Query("select coalesce(max(c.position), 0) from Chapter c where c.module.id = :moduleId")
    int maxPosition(@Param("moduleId") Long moduleId);
}
