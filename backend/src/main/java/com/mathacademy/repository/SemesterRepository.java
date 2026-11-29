package com.mathacademy.repository;

import com.mathacademy.entity.Semester;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SemesterRepository extends JpaRepository<Semester, Long> {

    List<Semester> findByCurriculumIdOrderByNumberAsc(Long curriculumId);

    Optional<Semester> findByCurriculumIdAndNumber(Long curriculumId, Integer number);
}
