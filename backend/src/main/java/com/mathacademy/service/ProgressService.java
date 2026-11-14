package com.mathacademy.service;

import com.mathacademy.dto.ProgressDto;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Enrollment;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonProgress;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.enums.ProgressStatus;
import com.mathacademy.repository.EnrollmentRepository;
import com.mathacademy.repository.LessonProgressRepository;
import com.mathacademy.repository.LessonRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * Lesson completion tracking. Curriculum progress is computed, not stored: completed lessons among the
 * lessons a student can currently study (visible, with published content).
 */
@Service
@RequiredArgsConstructor
public class ProgressService {

    private final LessonProgressRepository progressRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final NotificationService notificationService;

    public record CurriculumProgress(int completedLessons, int totalLessons, int percent, Set<Long> completedLessonIds,
                                     Lesson nextLesson) {
    }

    @Transactional(readOnly = true)
    public CurriculumProgress compute(Long studentId, Long curriculumId) {
        List<Lesson> lessons = lessonRepository.findAvailableInCurriculum(curriculumId);
        if (lessons.isEmpty()) {
            return new CurriculumProgress(0, 0, 0, Set.of(), null);
        }
        Set<Long> done = progressRepository.findLessonIds(studentId, ProgressStatus.COMPLETED,
                lessons.stream().map(Lesson::getId).toList());
        Lesson next = lessons.stream().filter(l -> !done.contains(l.getId())).findFirst().orElse(null);
        int total = lessons.size();
        int percent = Math.round(done.size() * 100f / total);
        return new CurriculumProgress(done.size(), total, percent, done, next);
    }

    @Transactional(readOnly = true)
    public boolean isCompleted(Long studentId, Long lessonId) {
        return progressRepository.findByStudentIdAndLessonId(studentId, lessonId)
                .map(LessonProgress::isCompleted).orElse(false);
    }

    /** Records that the student opened the lesson (for "continue where you left off"). */
    @Transactional
    public void touch(UserProfile student, Lesson lesson) {
        LessonProgress progress = findOrCreate(student, lesson);
        Instant now = Instant.now();
        if (progress.getFirstOpenedAt() == null) {
            progress.setFirstOpenedAt(now);
        }
        progress.setLastAccessedAt(now);
        progressRepository.save(progress);
    }

    /**
     * Marks a lesson complete; when every available lesson is done the ACTIVE enrollment becomes COMPLETED.
     * The caller must have verified that the student may study the lesson.
     */
    @Transactional
    public ProgressDto complete(UserProfile student, Lesson lesson) {
        LessonProgress progress = findOrCreate(student, lesson);
        Instant now = Instant.now();
        if (!progress.isCompleted()) {
            progress.setStatus(ProgressStatus.COMPLETED);
            progress.setCompletedAt(now);
        }
        if (progress.getFirstOpenedAt() == null) {
            progress.setFirstOpenedAt(now);
        }
        progress.setLastAccessedAt(now);
        progressRepository.saveAndFlush(progress);

        Curriculum curriculum = lesson.getCurriculum();
        CurriculumProgress cp = compute(student.getId(), curriculum.getId());
        boolean curriculumCompleted = false;
        if (cp.totalLessons() > 0 && cp.completedLessons() >= cp.totalLessons()) {
            Enrollment enrollment = enrollmentRepository.findFirstByStudentIdAndCurriculumIdAndStatusInOrderByCreatedAtDesc(
                    student.getId(), curriculum.getId(), EnumSet.of(EnrollmentStatus.ACTIVE)).orElse(null);
            if (enrollment != null) {
                enrollment.setStatus(EnrollmentStatus.COMPLETED);
                enrollment.setCompletedAt(now);
                curriculumCompleted = true;
                notificationService.notify(student, NotificationType.ENROLLMENT, "Programme terminé 🎉",
                        "Félicitations ! Vous avez terminé « " + curriculum.getTitle() + " ».",
                        "/student/curricula/" + curriculum.getId());
            }
        }
        return new ProgressDto(curriculum.getId(), cp.completedLessons(), cp.totalLessons(), cp.percent(), curriculumCompleted);
    }

    private LessonProgress findOrCreate(UserProfile student, Lesson lesson) {
        return progressRepository.findByStudentIdAndLessonId(student.getId(), lesson.getId()).orElseGet(() -> {
            LessonProgress p = new LessonProgress();
            p.setStudent(student);
            p.setLesson(lesson);
            p.setStatus(ProgressStatus.IN_PROGRESS);
            return p;
        });
    }
}
