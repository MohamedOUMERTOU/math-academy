package com.mathacademy.repository;

import com.mathacademy.entity.LessonAnswer;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LessonAnswerRepository extends JpaRepository<LessonAnswer, Long> {
}
