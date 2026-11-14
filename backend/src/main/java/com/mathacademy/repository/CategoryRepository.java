package com.mathacademy.repository;

import com.mathacademy.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    List<Category> findByCurriculumIdOrderByPositionAsc(Long curriculumId);

    @Query("select coalesce(max(c.position), 0) from Category c where c.curriculum.id = :curriculumId")
    int maxPosition(@Param("curriculumId") Long curriculumId);
}
