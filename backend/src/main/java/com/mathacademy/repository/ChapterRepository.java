package com.mathacademy.repository;

import com.mathacademy.entity.Chapter;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ChapterRepository extends JpaRepository<Chapter, Long> {

    List<Chapter> findByCategoryIdOrderByPositionAsc(Long categoryId);

    @Query("select coalesce(max(c.position), 0) from Chapter c where c.category.id = :categoryId")
    int maxPosition(@Param("categoryId") Long categoryId);
}
