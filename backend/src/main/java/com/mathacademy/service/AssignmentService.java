package com.mathacademy.service;

import com.mathacademy.dto.AssignedCurriculumDto;
import com.mathacademy.dto.AssignedLessonDto;
import com.mathacademy.dto.AssignmentDto;
import com.mathacademy.entity.Course;
import com.mathacademy.entity.Curriculum;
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
import com.mathacademy.mapper.CurriculumMapper;
import com.mathacademy.mapper.UserMapper;
import com.mathacademy.repository.LessonContentRepository;
import com.mathacademy.repository.TeacherAssignmentRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/** One current teacher per programme, chosen by an administrator. Only that teacher may write the programme's content. */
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
    public AssignmentDto assign(Long curriculumId, Long teacherId) {
        UserProfile admin = currentUserService.require();
        Curriculum curriculum = curriculumService.findCurriculum(curriculumId);
        UserProfile teacher = userProfileRepository.findById(teacherId)
                .orElseThrow(() -> new NotFoundException("User", teacherId));
        if (teacher.getRole() != UserRole.TEACHER) {
            throw BusinessException.badRequest("L'utilisateur choisi n'est pas enseignant");
        }
        if (teacher.getStatus() != AccountStatus.ACTIVE) {
            throw BusinessException.badRequest("Le compte de cet enseignant est suspendu");
        }

        TeacherAssignment current = assignmentRepository.findByCurriculumIdAndRevokedAtIsNull(curriculumId).orElse(null);
        if (current != null && current.getTeacher().getId().equals(teacherId)) {
            return toDto(current);
        }
        Instant now = Instant.now();
        if (current != null) {
            current.setRevokedAt(now);
            assignmentRepository.saveAndFlush(current); // free the "one current teacher" unique index first
        }
        TeacherAssignment a = new TeacherAssignment();
        a.setCurriculum(curriculum);
        a.setTeacher(teacher);
        a.setAssignedBy(userProfileRepository.getReferenceById(admin.getId()));
        a.setAssignedAt(now);
        assignmentRepository.saveAndFlush(a);

        auditService.record("TEACHER_ASSIGNED", "Curriculum", curriculumId, current == null
                ? Map.of("teacherId", teacherId)
                : Map.of("teacherId", teacherId, "previousTeacherId", current.getTeacher().getId()));
        notificationService.notify(teacher, NotificationType.CONTENT, "Nouveau programme attribué",
                "Vous êtes maintenant l'enseignant de « " + curriculum.getTitle() + " ».", "/teacher/curricula/" + curriculumId);
        return toDto(a);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void revoke(Long curriculumId) {
        Curriculum curriculum = curriculumService.findCurriculum(curriculumId);
        TeacherAssignment current = assignmentRepository.findByCurriculumIdAndRevokedAtIsNull(curriculumId)
                .orElseThrow(() -> BusinessException.badRequest("Aucun enseignant n'est attribué à ce programme"));
        current.setRevokedAt(Instant.now());
        auditService.record("TEACHER_UNASSIGNED", "Curriculum", curriculumId, Map.of("teacherId", current.getTeacher().getId()));
        notificationService.notify(current.getTeacher(), NotificationType.CONTENT, "Programme retiré",
                "Vous n'êtes plus l'enseignant de « " + curriculum.getTitle() + " ».", "/teacher");
    }

    /** The caller's programmes, each with its tree and the state of every lesson. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<AssignedCurriculumDto> myCurricula() {
        UserProfile me = currentUserService.require();
        return assignmentRepository.findCurrentByTeacher(me.getId()).stream().map(a -> {
            Curriculum c = a.getCurriculum();
            return new AssignedCurriculumDto(CurriculumMapper.toSummary(c), a.getAssignedAt(),
                    curriculumService.outline(c, CurriculumService.OutlineView.ADMIN, null),
                    lessonStates(lessonsOf(c), a.getAssignedAt()));
        }).toList();
    }

    /** The caller's lessons over all their programmes, with the state of their content, in reading order. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<AssignedLessonDto> myLessons() {
        UserProfile me = currentUserService.require();
        List<AssignedLessonDto> out = new ArrayList<>();
        for (TeacherAssignment a : assignmentRepository.findCurrentByTeacher(me.getId())) {
            out.addAll(lessonStates(lessonsOf(a.getCurriculum()), a.getAssignedAt()));
        }
        return out;
    }

    /** Live lessons of a programme, in reading order. */
    static List<Lesson> lessonsOf(Curriculum c) {
        return c.getSemesters().stream()
                .flatMap(s -> s.getChapters().stream())
                .flatMap(ch -> ch.getCourses().stream())
                .flatMap((Course co) -> co.getLessons().stream())
                .toList();
    }

    /** The content state of each lesson: published version, working version. */
    List<AssignedLessonDto> lessonStates(List<Lesson> lessons, Instant assignedAt) {
        if (lessons.isEmpty()) {
            return List.of();
        }
        List<Long> lessonIds = lessons.stream().map(Lesson::getId).toList();
        List<LessonContent> contents = contentRepository.findByLessonIdInAndStatusIn(lessonIds,
                EnumSet.of(ContentStatus.PUBLISHED, ContentStatus.DRAFT, ContentStatus.PENDING, ContentStatus.REJECTED));
        Map<Long, LessonContent> published = contents.stream().filter(c -> c.getStatus() == ContentStatus.PUBLISHED)
                .collect(Collectors.toMap(c -> c.getLesson().getId(), Function.identity()));
        Map<Long, LessonContent> working = contents.stream().filter(c -> c.getStatus().isWorking())
                .collect(Collectors.toMap(c -> c.getLesson().getId(), Function.identity()));
        return lessons.stream().map(l -> {
            LessonContent p = published.get(l.getId());
            LessonContent w = working.get(l.getId());
            return new AssignedLessonDto(ContentMapper.context(l), l.isVisibleToStudents(),
                    p == null ? null : p.getVersion(), p == null ? null : p.getPublishedAt(),
                    w == null ? null : w.getVersion(), w == null ? null : w.getStatus(), assignedAt);
        }).toList();
    }

    private static AssignmentDto toDto(TeacherAssignment a) {
        return new AssignmentDto(a.getCurriculum().getId(), UserMapper.toTeacherSummary(a.getTeacher()), a.getAssignedAt());
    }
}
