package com.mathacademy.repository;

import com.mathacademy.entity.Chapter;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ChapterRepository extends JpaRepository<Chapter, Long> {

    List<Chapter> findBySemesterIdOrderByPositionAsc(Long semesterId);

    /** Chapters of a curriculum in reading order. */
    @Query("""
            select c from Chapter c join fetch c.semester s
            where s.curriculum.id = :curriculumId
            order by s.number, c.position
            """)
    List<Chapter> findByCurriculum(@Param("curriculumId") Long curriculumId);

    @Query("select coalesce(max(c.position), 0) from Chapter c where c.semester.id = :semesterId")
    int maxPosition(@Param("semesterId") Long semesterId);
}
