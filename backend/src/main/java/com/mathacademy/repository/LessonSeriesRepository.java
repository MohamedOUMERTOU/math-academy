package com.mathacademy.repository;

import com.mathacademy.entity.LessonSeries;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LessonSeriesRepository extends JpaRepository<LessonSeries, Long> {
}
