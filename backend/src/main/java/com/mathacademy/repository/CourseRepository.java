package com.mathacademy.repository;

import com.mathacademy.entity.Course;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CourseRepository extends JpaRepository<Course, Long> {

    List<Course> findByChapterIdOrderByPositionAsc(Long chapterId);

    @Query("select coalesce(max(c.position), 0) from Course c where c.chapter.id = :chapterId")
    int maxPosition(@Param("chapterId") Long chapterId);
}
