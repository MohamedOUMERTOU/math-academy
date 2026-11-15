package com.mathacademy.repository;

import com.mathacademy.entity.ExamSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ExamSessionRepository extends JpaRepository<ExamSession, Long> {

    List<ExamSession> findByExamIdAndStudentIdOrderByStartedAtDesc(Long examId, Long studentId);

    /** Sessions the student has not closed, on some exams (the caller checks which are still running). */
    List<ExamSession> findByStudentIdAndExamIdInAndFinishedAtIsNull(Long studentId, Collection<Long> examIds);
}
