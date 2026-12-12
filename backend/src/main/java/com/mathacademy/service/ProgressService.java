package com.mathacademy.service;

import com.mathacademy.dto.ChapterResultDto;
import com.mathacademy.dto.ProgressDto;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Enrollment;
import com.mathacademy.entity.Exercise;
import com.mathacademy.entity.ExerciseAttempt;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonProgress;
import com.mathacademy.entity.Quiz;
import com.mathacademy.entity.QuizAttempt;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.AttemptStatus;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.enums.LessonState;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.enums.ProgressStatus;
import com.mathacademy.repository.EnrollmentRepository;
import com.mathacademy.repository.ExerciseAttemptRepository;
import com.mathacademy.repository.ExerciseRepository;
import com.mathacademy.repository.LessonProgressRepository;
import com.mathacademy.repository.LessonRepository;
import com.mathacademy.repository.QuizAttemptRepository;
import com.mathacademy.repository.QuizRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Lesson and curriculum progress, based on mastery rather than on reading.
 * <p>
 * A lesson is <b>mastered</b> when the student marked it as read and, in its chapter, every published quiz has a
 * finished attempt at or above its passing score and every published exercise has a graded attempt at or above
 * {@link #EXERCISE_PASS_PCT}. Curriculum progress counts
 * mastered lessons among the lessons a student can currently study; it is computed, not stored, so publishing a new
 * quiz on a chapter immediately asks students to pass it.
 */
@Service
@RequiredArgsConstructor
public class ProgressService {

    /** Score (%) an exercise attempt needs to count as passed. */
    public static final int EXERCISE_PASS_PCT = 50;

    private static final Set<AttemptStatus> FINISHED_QUIZ = EnumSet.of(AttemptStatus.SUBMITTED, AttemptStatus.EXPIRED);

    private final LessonProgressRepository progressRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final QuizRepository quizRepository;
    private final ExerciseRepository exerciseRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final ExerciseAttemptRepository exerciseAttemptRepository;
    private final NotificationService notificationService;

    /** {@code completedLessons} / {@code completedLessonIds} are the MASTERED lessons. */
    public record CurriculumProgress(int completedLessons, int totalLessons, int percent, Set<Long> completedLessonIds,
                                     Lesson nextLesson, Map<Long, LessonState> states) {
    }

    /** One lesson for one student: read or not, and how many of its chapter's quizzes / exercises are passed. */
    public record LessonCheck(boolean read, boolean started, int assessments, int passed) {
        public boolean mastered() {
            return read && passed >= assessments;
        }

        public LessonState state() {
            return mastered() ? LessonState.MASTERED : started || read ? LessonState.IN_PROGRESS : LessonState.NOT_STARTED;
        }
    }

    @Transactional(readOnly = true)
    public CurriculumProgress compute(Long studentId, Long curriculumId) {
        List<Lesson> lessons = lessonRepository.findAvailableInCurriculum(curriculumId);
        if (lessons.isEmpty()) {
            return new CurriculumProgress(0, 0, 0, Set.of(), null, Map.of());
        }
        Map<Long, LessonCheck> checks = check(studentId, lessons);
        Map<Long, LessonState> states = new LinkedHashMap<>();
        checks.forEach((id, c) -> states.put(id, c.state()));
        Set<Long> mastered = states.entrySet().stream().filter(e -> e.getValue() == LessonState.MASTERED)
                .map(Map.Entry::getKey).collect(Collectors.toSet());
        Lesson next = lessons.stream().filter(l -> !mastered.contains(l.getId())).findFirst().orElse(null);
        int total = lessons.size();
        return new CurriculumProgress(mastered.size(), total, Math.round(mastered.size() * 100f / total), mastered, next, states);
    }

    /** Per chapter: how many of its published quizzes and exercises the student passed (chapters with none passed are left out). */
    @Transactional(readOnly = true)
    public Map<Long, ChapterResultDto> chapterResults(Long studentId, List<Long> chapterIds) {
        if (chapterIds.isEmpty()) {
            return Map.of();
        }
        List<Quiz> quizzes = quizRepository.findByChapterIdInAndStatus(chapterIds, ContentStatus.PUBLISHED);
        List<Exercise> exercises = exerciseRepository.findByChapterIdInAndStatus(chapterIds, ContentStatus.PUBLISHED);
        Map<Long, Integer> quizPasses = new HashMap<>();
        if (!quizzes.isEmpty()) {
            quizAttemptRepository.findByStudentIdAndQuizIdInAndStatusIn(studentId, quizzes.stream().map(Quiz::getId).toList(), FINISHED_QUIZ)
                    .stream().filter(ProgressService::passed).map(QuizAttempt::getQuiz).distinct()
                    .forEach(q -> quizPasses.merge(q.getChapter().getId(), 1, Integer::sum));
        }
        Map<Long, Integer> exercisePasses = new HashMap<>();
        if (!exercises.isEmpty()) {
            exerciseAttemptRepository.findByStudentIdAndExerciseIdInAndStatus(studentId,
                            exercises.stream().map(Exercise::getId).toList(), AttemptStatus.GRADED)
                    .stream().filter(ProgressService::passed).map(ExerciseAttempt::getExercise).distinct()
                    .forEach(e -> exercisePasses.merge(e.getChapter().getId(), 1, Integer::sum));
        }
        Map<Long, ChapterResultDto> result = new LinkedHashMap<>();
        Set<Long> touched = new HashSet<>(quizPasses.keySet());
        touched.addAll(exercisePasses.keySet());
        for (Long id : chapterIds) {
            if (touched.contains(id)) {
                result.put(id, new ChapterResultDto(id, quizPasses.getOrDefault(id, 0), exercisePasses.getOrDefault(id, 0)));
            }
        }
        return result;
    }

    @Transactional(readOnly = true)
    public LessonCheck check(Long studentId, Lesson lesson) {
        return check(studentId, List.of(lesson)).get(lesson.getId());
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
     * Marks a lesson as read. It counts towards progress only once its assessment is passed (or right away when it
     * has none). The caller must have verified that the student may study the lesson.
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
        return refresh(student, lesson);
    }

    /**
     * Re-evaluates the curriculum of a lesson after the student read it, submitted a quiz or exercise, or had an
     * answer corrected. When every lesson is mastered, the ACTIVE enrollment becomes COMPLETED.
     */
    @Transactional
    public ProgressDto refresh(UserProfile student, Lesson lesson) {
        return refresh(student, lesson.getCurriculum(), lesson.getId());
    }

    /** Same, after a quiz or an exercise of the curriculum ({@code lessonId} null: no lesson to report on). */
    @Transactional
    public ProgressDto refresh(UserProfile student, Curriculum curriculum, Long lessonId) {
        CurriculumProgress cp = compute(student.getId(), curriculum.getId());
        boolean curriculumCompleted = false;
        if (cp.totalLessons() > 0 && cp.completedLessons() >= cp.totalLessons()) {
            Enrollment enrollment = enrollmentRepository.findFirstByStudentIdAndCurriculumIdAndStatusInOrderByCreatedAtDesc(
                    student.getId(), curriculum.getId(), EnumSet.of(EnrollmentStatus.ACTIVE)).orElse(null);
            if (enrollment != null) {
                enrollment.setStatus(EnrollmentStatus.COMPLETED);
                enrollment.setCompletedAt(Instant.now());
                curriculumCompleted = true;
                notificationService.notify(student, NotificationType.ENROLLMENT, "Programme terminé 🎉",
                        "Félicitations ! Vous maîtrisez toutes les leçons de « " + curriculum.getTitle() + " ».",
                        "/student/curricula/" + curriculum.getId());
            }
        }
        LessonState state = lessonId == null ? LessonState.NOT_STARTED : cp.states().getOrDefault(lessonId, LessonState.NOT_STARTED);
        return new ProgressDto(curriculum.getId(), cp.completedLessons(), cp.totalLessons(), cp.percent(),
                curriculumCompleted, state == LessonState.MASTERED);
    }

    private Map<Long, LessonCheck> check(Long studentId, List<Lesson> lessons) {
        List<Long> ids = lessons.stream().map(Lesson::getId).toList();
        Set<Long> read = progressRepository.findLessonIds(studentId, ProgressStatus.COMPLETED, ids);
        Set<Long> opened = new HashSet<>(progressRepository.findLessonIds(studentId, ProgressStatus.IN_PROGRESS, ids));
        opened.addAll(read);

        Map<Long, Long> chapterOf = new HashMap<>();
        for (Lesson l : lessons) {
            chapterOf.put(l.getId(), l.getChapter().getId());
        }
        List<Long> chapterIds = chapterOf.values().stream().distinct().toList();
        List<Quiz> quizzes = quizRepository.findByChapterIdInAndStatus(chapterIds, ContentStatus.PUBLISHED);
        List<Exercise> exercises = exerciseRepository.findByChapterIdInAndStatus(chapterIds, ContentStatus.PUBLISHED);
        Set<Long> passedQuizzes = quizzes.isEmpty() ? Set.of() : quizAttemptRepository
                .findByStudentIdAndQuizIdInAndStatusIn(studentId, quizzes.stream().map(Quiz::getId).toList(), FINISHED_QUIZ)
                .stream().filter(ProgressService::passed).map(a -> a.getQuiz().getId()).collect(Collectors.toSet());
        Set<Long> passedExercises = exercises.isEmpty() ? Set.of() : exerciseAttemptRepository
                .findByStudentIdAndExerciseIdInAndStatus(studentId, exercises.stream().map(Exercise::getId).toList(),
                        AttemptStatus.GRADED)
                .stream().filter(ProgressService::passed).map(a -> a.getExercise().getId()).collect(Collectors.toSet());

        Map<Long, Long> required = new HashMap<>();
        Map<Long, Long> passed = new HashMap<>();
        for (Quiz q : quizzes) {
            Long chapterId = q.getChapter().getId();
            required.merge(chapterId, 1L, Long::sum);
            if (passedQuizzes.contains(q.getId())) {
                passed.merge(chapterId, 1L, Long::sum);
            }
        }
        for (Exercise e : exercises) {
            Long chapterId = e.getChapter().getId();
            required.merge(chapterId, 1L, Long::sum);
            if (passedExercises.contains(e.getId())) {
                passed.merge(chapterId, 1L, Long::sum);
            }
        }
        Map<Long, LessonCheck> result = new LinkedHashMap<>();
        for (Long id : ids) {
            Long chapterId = chapterOf.get(id);
            result.put(id, new LessonCheck(read.contains(id), opened.contains(id) || passed.containsKey(chapterId),
                    required.getOrDefault(chapterId, 0L).intValue(), passed.getOrDefault(chapterId, 0L).intValue()));
        }
        return result;
    }

    /** Same rule as the "Réussi" badge students see: rounded percentage at or above the quiz's passing score. */
    static boolean passed(QuizAttempt a) {
        Integer pct = ExerciseService.percent(a.getScore(), a.getMaxScore());
        return pct != null && pct >= a.getQuiz().getPassingScorePct();
    }

    /** An exercise worth no points cannot be failed. */
    static boolean passed(ExerciseAttempt a) {
        Integer pct = ExerciseService.percent(a.getScore(), a.getMaxScore());
        return pct == null ? Objects.equals(a.getStatus(), AttemptStatus.GRADED) : pct >= EXERCISE_PASS_PCT;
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
