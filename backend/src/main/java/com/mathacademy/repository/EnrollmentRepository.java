package com.mathacademy.repository;

import com.mathacademy.entity.Enrollment;
import com.mathacademy.enums.EnrollmentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface EnrollmentRepository extends JpaRepository<Enrollment, Long>, JpaSpecificationExecutor<Enrollment> {

    boolean existsByStudentIdAndCurriculumIdAndStatusIn(Long studentId, Long curriculumId,
                                                        Collection<EnrollmentStatus> statuses);

    Optional<Enrollment> findFirstByStudentIdAndCurriculumIdAndStatusInOrderByCreatedAtDesc(
            Long studentId, Long curriculumId, Collection<EnrollmentStatus> statuses);

    Page<Enrollment> findByStudentId(Long studentId, Pageable pageable);

    List<Enrollment> findByStudentIdAndStatusInOrderByCreatedAtDesc(Long studentId, Collection<EnrollmentStatus> statuses);

    long countByStatus(EnrollmentStatus status);

    long countByCurriculumIdAndStatusIn(Long curriculumId, Collection<EnrollmentStatus> statuses);

    @Query("""
            select e.curriculum.id, count(e) from Enrollment e
            where e.status in :statuses
            group by e.curriculum.id order by count(e) desc
            """)
    List<Object[]> countByCurriculumGrouped(@Param("statuses") Collection<EnrollmentStatus> statuses, Pageable pageable);
}
