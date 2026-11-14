package com.mathacademy.entity;

import com.mathacademy.enums.ContentStatus;

import java.time.Instant;

/** Teacher-authored item that goes through the publication workflow (exercises, quizzes and past exams). */
public interface Reviewable {

    Long getId();

    String getTitle();

    UserProfile getAuthor();

    ContentStatus getStatus();

    void setStatus(ContentStatus status);

    void setSubmittedAt(Instant submittedAt);

    void setPublishedAt(Instant publishedAt);

    void setReviewComment(String reviewComment);
}
