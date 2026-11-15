package com.mathacademy.repository;

import com.mathacademy.entity.Chapter;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ChapterRepository extends JpaRepository<Chapter, Long> {

    List<Chapter> findByCategoryIdOrderByPositionAsc(Long categoryId);

    /** Chapters of a curriculum in reading order. */
    @Query("""
            select c from Chapter c join fetch c.category ca
            where ca.curriculum.id = :curriculumId and ca.deletedAt is null
            order by ca.position, c.position
            """)
    List<Chapter> findByCurriculum(@Param("curriculumId") Long curriculumId);

    @Query("select coalesce(max(c.position), 0) from Chapter c where c.category.id = :categoryId")
    int maxPosition(@Param("categoryId") Long categoryId);
}
