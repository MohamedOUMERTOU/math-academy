package com.mathacademy.repository;

import com.mathacademy.entity.Curriculum;
import com.mathacademy.enums.CurriculumStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;

public interface CurriculumRepository extends JpaRepository<Curriculum, Long>, JpaSpecificationExecutor<Curriculum> {

    boolean existsBySlug(String slug);

    long countByStatus(CurriculumStatus status);

    List<Curriculum> findTop6ByStatusAndFeaturedTrueOrderByCreatedAtDesc(CurriculumStatus status);

    List<Curriculum> findTop6ByStatusOrderByCreatedAtDesc(CurriculumStatus status);
}
