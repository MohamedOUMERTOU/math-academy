package com.mathacademy.service;

import com.mathacademy.dto.AssignedLessonDto;
import com.mathacademy.dto.AssignmentDto;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.TeacherAssignment;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.AccountStatus;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.enums.UserRole;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.ContentMapper;
import com.mathacademy.mapper.UserMapper;
import com.mathacademy.repository.LessonContentRepository;
import com.mathacademy.repository.TeacherAssignmentRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** One current teacher per lesson, chosen by an administrator. Only that teacher may edit the lesson's content. */
@Service
@RequiredArgsConstructor
public class AssignmentService {

    private final TeacherAssignmentRepository assignmentRepository;
    private final UserProfileRepository userProfileRepository;
    private final LessonContentRepository contentRepository;
    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public AssignmentDto assign(Long lessonId, Long teacherId) {
        UserProfile admin = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        UserProfile teacher = userProfileRepository.findById(teacherId)
                .orElseThrow(() -> new NotFoundException("User", teacherId));
        if (teacher.getRole() != UserRole.TEACHER) {
            throw BusinessException.badRequest("L'utilisateur choisi n'est pas enseignant");
        }
        if (teacher.getStatus() != AccountStatus.ACTIVE) {
            throw BusinessException.badRequest("Le compte de cet enseignant est suspendu");
        }

        TeacherAssignment current = assignmentRepository.findByLessonIdAndRevokedAtIsNull(lessonId).orElse(null);
        if (current != null && current.getTeacher().getId().equals(teacherId)) {
            return toDto(current);
        }
        Instant now = Instant.now();
        if (current != null) {
            current.setRevokedAt(now);
            assignmentRepository.saveAndFlush(current); // free the "one current teacher" unique index first
        }
        TeacherAssignment a = new TeacherAssignment();
        a.setLesson(lesson);
        a.setTeacher(teacher);
        a.setAssignedBy(userProfileRepository.getReferenceById(admin.getId()));
        a.setAssignedAt(now);
        assignmentRepository.saveAndFlush(a);

        auditService.record("TEACHER_ASSIGNED", "Lesson", lessonId, current == null
                ? Map.of("teacherId", teacherId)
                : Map.of("teacherId", teacherId, "previousTeacherId", current.getTeacher().getId()));
        notificationService.notify(teacher, NotificationType.CONTENT, "Nouvelle leçon attribuée",
                "Vous êtes maintenant responsable de « " + lesson.getTitle() + " ».", "/teacher/lessons/" + lessonId);
        return toDto(a);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void revoke(Long lessonId) {
        curriculumService.findLesson(lessonId);
        TeacherAssignment current = assignmentRepository.findByLessonIdAndRevokedAtIsNull(lessonId)
                .orElseThrow(() -> BusinessException.badRequest("Aucun enseignant n'est attribué à cette leçon"));
        current.setRevokedAt(Instant.now());
        auditService.record("TEACHER_UNASSIGNED", "Lesson", lessonId, Map.of("teacherId", current.getTeacher().getId()));
        notificationService.notify(current.getTeacher(), NotificationType.CONTENT, "Leçon retirée",
                "Vous n'êtes plus responsable de « " + current.getLesson().getTitle() + " ».", "/teacher/lessons");
    }

    /** The caller's lessons with the state of their content, in curriculum reading order. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<AssignedLessonDto> myLessons() {
        UserProfile me = currentUserService.require();
        List<TeacherAssignment> assignments = assignmentRepository.findCurrentByTeacher(me.getId());
        if (assignments.isEmpty()) {
            return List.of();
        }
        List<Long> lessonIds = assignments.stream().map(a -> a.getLesson().getId()).toList();
        List<LessonContent> contents = contentRepository.findByLessonIdInAndStatusIn(lessonIds,
                EnumSet.of(ContentStatus.PUBLISHED, ContentStatus.DRAFT, ContentStatus.PENDING, ContentStatus.REJECTED));
        Map<Long, LessonContent> published = contents.stream().filter(c -> c.getStatus() == ContentStatus.PUBLISHED)
                .collect(Collectors.toMap(c -> c.getLesson().getId(), Function.identity()));
        Map<Long, LessonContent> working = contents.stream().filter(c -> c.getStatus().isWorking())
                .collect(Collectors.toMap(c -> c.getLesson().getId(), Function.identity()));

        return assignments.stream().map(a -> {
            Lesson l = a.getLesson();
            LessonContent p = published.get(l.getId());
            LessonContent w = working.get(l.getId());
            return new AssignedLessonDto(ContentMapper.context(l), l.isVisibleToStudents(),
                    p == null ? null : p.getVersion(), p == null ? null : p.getPublishedAt(),
                    w == null ? null : w.getVersion(), w == null ? null : w.getStatus(), a.getAssignedAt());
        }).toList();
    }

    private static AssignmentDto toDto(TeacherAssignment a) {
        return new AssignmentDto(a.getLesson().getId(), UserMapper.toTeacherSummary(a.getTeacher()), a.getAssignedAt());
    }
}
