package com.mathacademy.repository;

import com.mathacademy.entity.ContentReview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ContentReviewRepository extends JpaRepository<ContentReview, Long> {

    List<ContentReview> findByLessonContentLessonIdOrderByCreatedAtDesc(Long lessonId);
}
