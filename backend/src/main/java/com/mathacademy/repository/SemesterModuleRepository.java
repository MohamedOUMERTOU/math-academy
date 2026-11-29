package com.mathacademy.repository;

import com.mathacademy.entity.SemesterModule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface SemesterModuleRepository extends JpaRepository<SemesterModule, Long> {

    List<SemesterModule> findBySemesterIdOrderByPositionAsc(Long semesterId);

    @Query("select coalesce(max(m.position), 0) from SemesterModule m where m.semester.id = :semesterId")
    int maxPosition(@Param("semesterId") Long semesterId);
}
