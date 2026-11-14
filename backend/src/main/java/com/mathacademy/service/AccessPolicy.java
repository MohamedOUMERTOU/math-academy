package com.mathacademy.service;

import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.exception.ForbiddenException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.repository.EnrollmentRepository;
import com.mathacademy.repository.TeacherAssignmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.EnumSet;
import java.util.Optional;
import java.util.Set;

/**
 * Ownership, assignment and enrollment rules, always evaluated against the caller resolved from the JWT
 * (never against an id sent by the client). Role checks stay in {@code @PreAuthorize} on services.
 */
@Service
@RequiredArgsConstructor
public class AccessPolicy {

    private static final Set<EnrollmentStatus> ACCESS_STATUSES = EnumSet.of(EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED);

    private final CurrentUserService currentUserService;
    private final TeacherAssignmentRepository assignmentRepository;
    private final EnrollmentRepository enrollmentRepository;

    /** Admins, or the teacher currently assigned to the lesson. */
    public boolean canEditLesson(Lesson lesson, UserProfile user) {
        return currentUserService.isAdmin()
                || assignmentRepository.existsByLessonIdAndTeacherIdAndRevokedAtIsNull(lesson.getId(), user.getId());
    }

    public void assertCanEditLesson(Lesson lesson, UserProfile user) {
        if (!canEditLesson(lesson, user)) {
            throw new ForbiddenException("Vous ne pouvez modifier que le contenu des leçons qui vous sont attribuées");
        }
    }

    /** Enrollment status that grants access to the curriculum's content, if any. */
    public Optional<EnrollmentStatus> accessStatus(Curriculum curriculum, UserProfile user) {
        return enrollmentRepository
                .findFirstByStudentIdAndCurriculumIdAndStatusInOrderByCreatedAtDesc(user.getId(), curriculum.getId(), ACCESS_STATUSES)
                .map(e -> e.getStatus());
    }

    /** Admins, teachers assigned to a lesson of the curriculum, and students with an ACTIVE/COMPLETED enrollment. */
    public boolean canStudyCurriculum(Curriculum curriculum, UserProfile user) {
        return currentUserService.isAdmin()
                || assignmentRepository.teachesInCurriculum(user.getId(), curriculum.getId())
                || accessStatus(curriculum, user).isPresent();
    }

    public void assertCanStudyCurriculum(Curriculum curriculum, UserProfile user) {
        if (!canStudyCurriculum(curriculum, user)) {
            throw new ForbiddenException("Inscrivez-vous à ce programme (et attendez la validation) pour accéder à ses leçons");
        }
    }

    /**
     * Published lesson content: admins and the assigned teacher always; enrolled students only when the
     * lesson is visible (active through all its parents, curriculum published).
     */
    public void assertCanStudyLesson(Lesson lesson, UserProfile user) {
        if (canEditLesson(lesson, user)) {
            return;
        }
        assertCanStudyCurriculum(lesson.getCurriculum(), user);
        if (!lesson.isVisibleToStudents()) {
            throw new NotFoundException("Lesson", lesson.getId());
        }
    }
}
