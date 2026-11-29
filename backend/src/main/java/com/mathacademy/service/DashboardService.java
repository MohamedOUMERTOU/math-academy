package com.mathacademy.service;

import com.mathacademy.dto.ActivityDto;
import com.mathacademy.dto.AdminStatsDto;
import com.mathacademy.dto.AssignedLessonDto;
import com.mathacademy.dto.AttemptSummaryDto;
import com.mathacademy.dto.CurriculumProgressDto;
import com.mathacademy.dto.CurriculumStatDto;
import com.mathacademy.dto.CurriculumSummaryDto;
import com.mathacademy.dto.PublicStatsDto;
import com.mathacademy.dto.StudentDashboardDto;
import com.mathacademy.dto.TeacherDashboardDto;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Enrollment;
import com.mathacademy.entity.LessonProgress;
import com.mathacademy.entity.QuizAttempt;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.CurriculumStatus;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.enums.RoleRequestStatus;
import com.mathacademy.enums.UserRole;
import com.mathacademy.mapper.CurriculumMapper;
import com.mathacademy.mapper.UserMapper;
import com.mathacademy.repository.CurriculumRepository;
import com.mathacademy.repository.EnrollmentRepository;
import com.mathacademy.repository.ExamRepository;
import com.mathacademy.repository.ExerciseAttemptRepository;
import com.mathacademy.repository.ExerciseRepository;
import com.mathacademy.repository.LessonContentRepository;
import com.mathacademy.repository.LessonProgressRepository;
import com.mathacademy.repository.LessonRepository;
import com.mathacademy.repository.NotificationRepository;
import com.mathacademy.repository.QuizRepository;
import com.mathacademy.repository.TeacherAssignmentRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/** Aggregated views for the three dashboards and the public home page. */
@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final int MAX_ACTIVITIES = 8;

    private final CurrentUserService currentUserService;
    private final UserProfileRepository userProfileRepository;
    private final CurriculumRepository curriculumRepository;
    private final LessonRepository lessonRepository;
    private final LessonContentRepository contentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonProgressRepository progressRepository;
    private final NotificationRepository notificationRepository;
    private final ProgressService progressService;
    private final AssignmentService assignmentService;
    private final ExerciseService exerciseService;
    private final QuizService quizService;
    private final ExerciseRepository exerciseRepository;
    private final QuizRepository quizRepository;
    private final ExamRepository examRepository;
    private final TeacherAssignmentRepository assignmentRepository;
    private final ExerciseAttemptRepository exerciseAttemptRepository;

    @Transactional(readOnly = true)
    public PublicStatsDto publicStats() {
        return new PublicStatsDto(
                userProfileRepository.countByRole(UserRole.STUDENT),
                userProfileRepository.countByRole(UserRole.TEACHER),
                curriculumRepository.countByStatus(CurriculumStatus.PUBLISHED),
                contentRepository.countByStatus(ContentStatus.PUBLISHED));
    }

    @PreAuthorize("hasRole('STUDENT')")
    @Transactional(readOnly = true)
    public StudentDashboardDto student() {
        UserProfile me = currentUserService.require();
        List<Enrollment> enrollments = enrollmentRepository.findByStudentIdAndStatusInOrderByCreatedAtDesc(
                me.getId(), EnumSet.of(EnrollmentStatus.PENDING, EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED));

        List<CurriculumProgressDto> enrolled = enrollments.stream().map(e -> toCurriculumProgress(me, e)).toList();
        int active = count(enrollments, EnrollmentStatus.ACTIVE);
        int completed = count(enrollments, EnrollmentStatus.COMPLETED);
        int pending = count(enrollments, EnrollmentStatus.PENDING);
        int average = (int) Math.round(enrolled.stream()
                .filter(c -> c.status() != EnrollmentStatus.PENDING)
                .mapToInt(CurriculumProgressDto::progressPercent).average().orElse(0));

        Set<Long> enrolledIds = enrollments.stream().map(e -> e.getCurriculum().getId()).collect(Collectors.toSet());
        List<CurriculumSummaryDto> recommended = curriculumRepository.findTop6ByStatusOrderByCreatedAtDesc(CurriculumStatus.PUBLISHED)
                .stream()
                .filter(c -> !enrolledIds.contains(c.getId()))
                .limit(3)
                .map(CurriculumMapper::toSummary)
                .toList();

        List<QuizAttempt> quizAttempts = quizService.finishedAttempts(me);
        int averageQuiz = (int) Math.round(quizAttempts.stream()
                .map(a -> ExerciseService.percent(a.getScore(), a.getMaxScore())).filter(Objects::nonNull)
                .mapToInt(Integer::intValue).average().orElse(0));
        List<AttemptSummaryDto> results = new ArrayList<>(exerciseService.recentAttempts(me));
        results.addAll(quizService.recentAttempts(me));
        results.sort(Comparator.comparing(AttemptSummaryDto::submittedAt, Comparator.nullsLast(Comparator.reverseOrder())));

        return new StudentDashboardDto(UserMapper.toDto(me), active, completed, pending,
                enrolled.stream().mapToLong(CurriculumProgressDto::completedLessons).sum(), average,
                exerciseAttemptRepository.countDistinctExercises(me.getId()), quizAttempts.size(), averageQuiz, enrolled,
                recommended, results.stream().limit(5).toList(), recentActivities(me, enrollments),
                notificationRepository.countByRecipientIdAndReadFalse(me.getId()),
                exerciseService.mistakes().stream().filter(m -> m.due()).count());
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public TeacherDashboardDto teacher() {
        List<AssignedLessonDto> lessons = assignmentService.myLessons();
        int published = (int) lessons.stream().filter(l -> l.publishedVersion() != null).count();
        int empty = (int) lessons.stream().filter(l -> l.publishedVersion() == null && l.workingStatus() == null).count();
        UserProfile me = currentUserService.require();
        List<CurriculumSummaryDto> curricula = assignmentRepository.findCurrentByTeacher(me.getId()).stream()
                .map(a -> CurriculumMapper.toSummary(a.getCurriculum())).toList();
        return new TeacherDashboardDto(lessons.size(), published,
                countWorking(lessons, ContentStatus.DRAFT), countWorking(lessons, ContentStatus.PENDING),
                countWorking(lessons, ContentStatus.REJECTED), empty,
                exerciseService.countAwaitingCorrection(me), curricula, lessons);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public AdminStatsDto admin() {
        List<Object[]> grouped = enrollmentRepository.countByCurriculumGrouped(
                EnumSet.of(EnrollmentStatus.PENDING, EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED), PageRequest.of(0, 5));
        List<Long> ids = grouped.stream().map(r -> (Long) r[0]).toList();
        Map<Long, String> titles = curriculumRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Curriculum::getId, Curriculum::getTitle));
        List<CurriculumStatDto> top = grouped.stream()
                .filter(r -> titles.containsKey((Long) r[0]))
                .map(r -> new CurriculumStatDto((Long) r[0], titles.get((Long) r[0]), ((Number) r[1]).longValue()))
                .toList();

        return new AdminStatsDto(
                userProfileRepository.countByRole(UserRole.STUDENT),
                userProfileRepository.countByRole(UserRole.TEACHER),
                userProfileRepository.countByRole(UserRole.ADMIN),
                curriculumRepository.count(),
                curriculumRepository.countByStatus(CurriculumStatus.PUBLISHED),
                lessonRepository.countAllLive(),
                lessonRepository.countUnassigned(),
                contentRepository.countByStatus(ContentStatus.PENDING) + exerciseRepository.countByStatus(ContentStatus.PENDING)
                        + quizRepository.countByStatus(ContentStatus.PENDING) + examRepository.countByStatus(ContentStatus.PENDING),
                enrollmentRepository.count(),
                enrollmentRepository.countByStatus(EnrollmentStatus.ACTIVE),
                enrollmentRepository.countByStatus(EnrollmentStatus.PENDING),
                enrollmentRepository.countByStatus(EnrollmentStatus.COMPLETED),
                userProfileRepository.findByRoleRequestStatus(RoleRequestStatus.PENDING, Pageable.ofSize(1)).getTotalElements(),
                top);
    }

    private CurriculumProgressDto toCurriculumProgress(UserProfile me, Enrollment e) {
        Curriculum c = e.getCurriculum();
        ProgressService.CurriculumProgress p = progressService.compute(me.getId(), c.getId());
        return new CurriculumProgressDto(e.getId(), c.getId(), c.getTitle(), CurriculumMapper.thumbnailUrl(c), e.getStatus(),
                p.completedLessons(), p.totalLessons(), p.percent(),
                p.nextLesson() == null ? null : p.nextLesson().getId(),
                p.nextLesson() == null ? null : p.nextLesson().getTitle());
    }

    private List<ActivityDto> recentActivities(UserProfile me, List<Enrollment> enrollments) {
        List<ActivityDto> activities = new ArrayList<>();
        for (Enrollment e : enrollments.stream().limit(5).toList()) {
            String link = "/student/curricula/" + e.getCurriculum().getId();
            activities.add(new ActivityDto("ENROLLMENT", "Inscription à " + e.getCurriculum().getTitle(),
                    "Statut : " + EnrollmentService.STATUS_LABELS.get(e.getStatus()), link, e.getCreatedAt()));
            if (e.getCompletedAt() != null) {
                activities.add(new ActivityDto("CURRICULUM_COMPLETED", "Programme terminé : " + e.getCurriculum().getTitle(),
                        "Félicitations !", link, e.getCompletedAt()));
            }
        }
        for (LessonProgress p : progressRepository.findTop10ByStudentIdAndLastAccessedAtNotNullOrderByLastAccessedAtDesc(me.getId())) {
            if (p.getLesson().isDeleted()) {
                continue;
            }
            String curriculumTitle = p.getLesson().getCurriculum().getTitle();
            String link = "/student/lessons/" + p.getLesson().getId();
            if (p.isCompleted() && p.getCompletedAt() != null) {
                activities.add(new ActivityDto("LESSON_COMPLETED", "Leçon lue : " + p.getLesson().getTitle(),
                        curriculumTitle, link, p.getCompletedAt()));
            } else {
                activities.add(new ActivityDto("LESSON_OPENED", "Leçon ouverte : " + p.getLesson().getTitle(),
                        curriculumTitle, link, p.getLastAccessedAt()));
            }
        }
        return activities.stream()
                .filter(a -> a.occurredAt() != null)
                .sorted(Comparator.comparing(ActivityDto::occurredAt).reversed())
                .limit(MAX_ACTIVITIES)
                .toList();
    }

    private static int count(List<Enrollment> enrollments, EnrollmentStatus status) {
        return (int) enrollments.stream().filter(e -> e.getStatus() == status).count();
    }

    private static int countWorking(List<AssignedLessonDto> lessons, ContentStatus status) {
        return (int) lessons.stream().filter(l -> l.workingStatus() == status).count();
    }
}
