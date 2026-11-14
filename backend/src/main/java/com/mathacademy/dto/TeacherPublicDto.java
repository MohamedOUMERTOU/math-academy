package com.mathacademy.dto;

/** Teacher card on the public site (home page, about page). */
public record TeacherPublicDto(Long id, String fullName, String bio, long assignedLessons) {
}
