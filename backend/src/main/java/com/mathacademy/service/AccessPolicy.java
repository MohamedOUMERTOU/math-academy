package com.mathacademy.service;

import com.mathacademy.entity.Chapter;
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
 * One teacher is assigned to a whole programme and writes everything in it.
 */
@Service
@RequiredArgsConstructor
public class AccessPolicy {

    private static final Set<EnrollmentStatus> ACCESS_STATUSES = EnumSet.of(EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED);

    private final CurrentUserService currentUserService;
    private final TeacherAssignmentRepository assignmentRepository;
    private final EnrollmentRepository enrollmentRepository;

    /** Admins, or the teacher currently assigned to the programme. */
    public boolean canEditCurriculum(Curriculum curriculum, UserProfile user) {
        return currentUserService.isAdmin() || assignmentRepository.teachesInCurriculum(user.getId(), curriculum.getId());
    }

    /**
     * Whether content submitted now for this programme waits for an administrator. Administrators publish their own
     * content directly: they are the ones who would approve it.
     */
    public boolean needsApproval(Curriculum curriculum) {
        return curriculum.isContentApprovalRequired() && !currentUserService.isAdmin();
    }

    public void assertCanEditCurriculum(Curriculum curriculum, UserProfile user) {
        if (!canEditCurriculum(curriculum, user)) {
            throw new ForbiddenException("Vous ne pouvez modifier que le contenu des programmes qui vous sont attribués");
        }
    }

    public boolean canEditLesson(Lesson lesson, UserProfile user) {
        return canEditCurriculum(lesson.getCurriculum(), user);
    }

    public void assertCanEditLesson(Lesson lesson, UserProfile user) {
        assertCanEditCurriculum(lesson.getCurriculum(), user);
    }

    public void assertCanEditChapter(Chapter chapter, UserProfile user) {
        assertCanEditCurriculum(chapter.getCurriculum(), user);
    }

    /** Enrollment status that grants access to the curriculum's content, if any. */
    public Optional<EnrollmentStatus> accessStatus(Curriculum curriculum, UserProfile user) {
        return enrollmentRepository
                .findFirstByStudentIdAndCurriculumIdAndStatusInOrderByCreatedAtDesc(user.getId(), curriculum.getId(), ACCESS_STATUSES)
                .map(e -> e.getStatus());
    }

    /** Admins, the programme's teacher, and students with an ACTIVE/COMPLETED enrollment. */
    public boolean canStudyCurriculum(Curriculum curriculum, UserProfile user) {
        return canEditCurriculum(curriculum, user) || accessStatus(curriculum, user).isPresent();
    }

    public void assertCanStudyCurriculum(Curriculum curriculum, UserProfile user) {
        if (!canStudyCurriculum(curriculum, user)) {
            throw new ForbiddenException("Inscrivez-vous à ce programme (et attendez la validation) pour accéder à ses leçons");
        }
    }

    /**
     * Published lesson content: admins and the programme's teacher always; enrolled students only when the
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

    /** Same rule for a chapter's quizzes, exercises, series and tips. */
    public void assertCanStudyChapter(Chapter chapter, UserProfile user) {
        if (canEditCurriculum(chapter.getCurriculum(), user)) {
            return;
        }
        assertCanStudyCurriculum(chapter.getCurriculum(), user);
        if (!chapter.isVisibleToStudents()) {
            throw new NotFoundException("Chapter", chapter.getId());
        }
    }
}
