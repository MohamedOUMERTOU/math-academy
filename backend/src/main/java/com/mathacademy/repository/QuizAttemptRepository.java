package com.mathacademy.repository;

import com.mathacademy.entity.QuizAttempt;
import com.mathacademy.enums.AttemptStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, Long> {

    List<QuizAttempt> findByQuizIdAndStudentIdOrderByAttemptNumberAsc(Long quizId, Long studentId);

    Optional<QuizAttempt> findFirstByQuizIdAndStudentIdAndStatus(Long quizId, Long studentId, AttemptStatus status);

    long countByQuizId(Long quizId);

    Page<QuizAttempt> findByStudentIdAndStatusIn(Long studentId, Collection<AttemptStatus> statuses, Pageable pageable);

    List<QuizAttempt> findByStudentIdAndStatusIn(Long studentId, Collection<AttemptStatus> statuses);
}
