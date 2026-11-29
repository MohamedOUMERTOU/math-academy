package com.mathacademy.service;

import com.mathacademy.dto.AnswerInput;
import com.mathacademy.dto.AnswerResultDto;
import com.mathacademy.dto.AttemptResultDto;
import com.mathacademy.dto.AttemptSummaryDto;
import com.mathacademy.dto.CorrectionQueueItemDto;
import com.mathacademy.dto.ExerciseDto;
import com.mathacademy.dto.ExerciseForStudentDto;
import com.mathacademy.dto.ExerciseRequest;
import com.mathacademy.dto.ExerciseSummaryDto;
import com.mathacademy.dto.MistakeDto;
import com.mathacademy.dto.OptionInput;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.dto.QuestionInput;
import com.mathacademy.entity.Exercise;
import com.mathacademy.entity.ExerciseAnswer;
import com.mathacademy.entity.ExerciseAttempt;
import com.mathacademy.entity.ExerciseCorrection;
import com.mathacademy.entity.ExerciseOption;
import com.mathacademy.entity.ExerciseQuestion;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.AttemptStatus;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.enums.QuestionType;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.ForbiddenException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.ContentMapper;
import com.mathacademy.mapper.QuestionMapper;
import com.mathacademy.repository.ExerciseAttemptRepository;
import com.mathacademy.repository.ExerciseRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Chapter exercises: authored by the programme's teacher (same publication workflow as content), solved by enrolled
 * students with unlimited attempts. Choice, numeric and expression answers are graded automatically; TEXT answers
 * wait for the teacher's correction. Questions are locked once an exercise has attempts.
 */
@Service
@RequiredArgsConstructor
public class ExerciseService {

    /** A wrong answer comes back for review this long after it was given. */
    public static final Duration REVIEW_DELAY = Duration.ofDays(2);

    private final ExerciseRepository exerciseRepository;
    private final ExerciseAttemptRepository attemptRepository;
    private final UserProfileRepository userProfileRepository;
    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final QuestionAuthoring authoring;
    private final AnswerGrader grader;
    private final PublicationWorkflow workflow;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final ProgressService progressService;

    // ------------------------------------------------------------------ teacher authoring

    @Transactional(readOnly = true)
    public List<ExerciseDto> forChapter(Long chapterId) {
        return exerciseRepository.findByChapterIdOrderByPositionAscIdAsc(chapterId).stream().map(this::toDto).toList();
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExerciseDto create(Long chapterId, ExerciseRequest request) {
        UserProfile me = currentUserService.require();
        Chapter chapter = curriculumService.findChapter(chapterId);
        accessPolicy.assertCanEditChapter(chapter, me);
        authoring.validate(request.questions(), true);
        Exercise e = new Exercise();
        e.setChapter(chapter);
        e.setAuthor(userProfileRepository.getReferenceById(me.getId()));
        e.setPosition(exerciseRepository.maxPosition(chapterId) + 1);
        e.setStatus(ContentStatus.DRAFT);
        apply(e, request);
        exerciseRepository.saveAndFlush(e);
        return toDto(e);
    }

    /** Replaces the exercise and its questions. A published exercise without attempts goes back to DRAFT. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExerciseDto update(Long id, ExerciseRequest request) {
        Exercise e = findEditable(id);
        if (e.getStatus() == ContentStatus.PENDING) {
            throw BusinessException.conflict("Cet exercice est en cours de validation. Retirez-le pour le modifier.");
        }
        if (attemptRepository.countByExerciseId(id) > 0) {
            throw BusinessException.conflict("Des élèves ont déjà répondu à cet exercice : archivez-le et créez-en un nouveau");
        }
        authoring.validate(request.questions(), true);
        e.getQuestions().clear();
        exerciseRepository.flush();
        apply(e, request);
        e.setStatus(ContentStatus.DRAFT);
        exerciseRepository.saveAndFlush(e);
        return toDto(e);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExerciseDto submit(Long id) {
        Exercise e = findEditable(id);
        workflow.submit(e, currentUserService.require());
        return toDto(e);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExerciseDto withdraw(Long id) {
        Exercise e = findEditable(id);
        workflow.withdraw(e);
        return toDto(e);
    }

    /** Deletes an unused exercise; one with attempts is ARCHIVED instead so results stay available. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public void delete(Long id) {
        Exercise e = findEditable(id);
        if (attemptRepository.countByExerciseId(id) > 0) {
            e.setStatus(ContentStatus.ARCHIVED);
            auditService.record("EXERCISE_ARCHIVED", "Exercise", id, Map.of("title", e.getTitle()));
        } else {
            e.markDeleted();
            auditService.record("EXERCISE_DELETED", "Exercise", id, Map.of("title", e.getTitle()));
        }
    }

    // ------------------------------------------------------------------ admin review

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ExerciseDto get(Long id) {
        return toDto(find(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ExerciseDto approve(Long id) {
        Exercise e = find(id);
        workflow.approve(e, currentUserService.require());
        return toDto(e);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ExerciseDto reject(Long id, String comment) {
        Exercise e = find(id);
        workflow.reject(e, currentUserService.require(), comment);
        return toDto(e);
    }

    @Transactional(readOnly = true)
    public List<Exercise> pending() {
        return exerciseRepository.findByStatus(ContentStatus.PENDING, Pageable.unpaged()).getContent();
    }

    // ------------------------------------------------------------------ student

    /** Published exercises of a chapter with the student's own results. */
    @Transactional(readOnly = true)
    public List<ExerciseSummaryDto> summaries(Long chapterId, UserProfile student) {
        return exerciseRepository.findByChapterIdAndStatusOrderByPositionAscIdAsc(chapterId, ContentStatus.PUBLISHED).stream()
                .map(e -> {
                    List<ExerciseAttempt> attempts = attemptRepository.findByExerciseIdAndStudentIdOrderBySubmittedAtDesc(
                            e.getId(), student.getId());
                    BigDecimal best = attempts.stream().map(ExerciseAttempt::getScore).filter(Objects::nonNull)
                            .max(Comparator.naturalOrder()).orElse(null);
                    return new ExerciseSummaryDto(e.getId(), e.getTitle(), e.getDifficulty(), e.getQuestions().size(),
                            attempts.size(), attempts.isEmpty() ? null : attempts.get(0).getStatus(), best, maxScore(e));
                }).toList();
    }

    @Transactional(readOnly = true)
    public ExerciseForStudentDto forStudent(Long id) {
        UserProfile me = currentUserService.require();
        Exercise e = findPublishedFor(id, me);
        List<AttemptSummaryDto> attempts = attemptRepository.findByExerciseIdAndStudentIdOrderBySubmittedAtDesc(id, me.getId())
                .stream().map(ExerciseService::toSummary).toList();
        return new ExerciseForStudentDto(e.getId(), e.getChapter().getId(), e.getChapter().getTitle(), e.getTitle(),
                e.getInstructions(), e.getDifficulty(), e.getQuestions().stream().map(QuestionMapper::toStudent).toList(),
                attempts);
    }

    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public AttemptResultDto submitAttempt(Long exerciseId, List<AnswerInput> answers) {
        UserProfile me = currentUserService.require();
        Exercise e = findPublishedFor(exerciseId, me);
        Map<Long, AnswerInput> byQuestion = answers.stream()
                .collect(Collectors.toMap(AnswerInput::questionId, Function.identity(), (a, b) -> b));

        Instant now = Instant.now();
        ExerciseAttempt attempt = new ExerciseAttempt();
        attempt.setExercise(e);
        attempt.setStudent(me);
        attempt.setStartedAt(now);
        attempt.setSubmittedAt(now);
        boolean manual = false;
        for (ExerciseQuestion q : e.getQuestions()) {
            AnswerInput in = byQuestion.get(q.getId());
            ExerciseAnswer a = new ExerciseAnswer();
            a.setAttempt(attempt);
            a.setQuestion(q);
            if (in != null) {
                a.setSelectedOptionIds(in.selectedOptionIds() == null ? List.of() : List.copyOf(in.selectedOptionIds()));
                a.setAnswerNumeric(in.numeric());
                a.setAnswerText(StringUtils.hasText(in.text()) ? in.text().trim() : null);
            }
            AnswerGrader.Grade grade = grader.grade(q, a.getSelectedOptionIds(), a.getAnswerNumeric(), a.getAnswerText());
            a.setAutoCorrect(grade.correct());
            a.setAutoPoints(grade.points());
            manual |= q.getType() == QuestionType.TEXT;
            attempt.getAnswers().add(a);
        }
        attempt.setStatus(manual ? AttemptStatus.SUBMITTED : AttemptStatus.GRADED);
        rescore(attempt);
        attemptRepository.saveAndFlush(attempt);
        if (attempt.getStatus() == AttemptStatus.GRADED) {
            progressService.refresh(me, e.getChapter().getCurriculum(), null);
        }
        return toResult(attempt);
    }

    @Transactional(readOnly = true)
    public AttemptResultDto attempt(Long attemptId) {
        UserProfile me = currentUserService.require();
        ExerciseAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new NotFoundException("Attempt", attemptId));
        if (!attempt.getStudent().getId().equals(me.getId())
                && !accessPolicy.canEditCurriculum(attempt.getExercise().getChapter().getCurriculum(), me)) {
            throw new ForbiddenException("Cette tentative ne vous appartient pas");
        }
        return toResult(attempt);
    }

    @Transactional(readOnly = true)
    public List<AttemptSummaryDto> recentAttempts(UserProfile student) {
        return attemptRepository.findTop50ByStudentIdOrderBySubmittedAtDesc(student.getId()).stream()
                .map(ExerciseService::toSummary)
                .toList();
    }

    /**
     * Error notebook: the questions the student got wrong in their latest graded attempt at each exercise that is
     * still published. Answering the exercise again correctly removes them. Those due for review come first.
     */
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional(readOnly = true)
    public List<MistakeDto> mistakes() {
        UserProfile me = currentUserService.require();
        Instant dueBefore = Instant.now().minus(REVIEW_DELAY);
        Set<Long> seen = new HashSet<>();
        List<MistakeDto> mistakes = new ArrayList<>();
        for (ExerciseAttempt attempt : attemptRepository.findByStudentIdAndStatusOrderBySubmittedAtDesc(me.getId(), AttemptStatus.GRADED)) {
            Exercise e = attempt.getExercise();
            if (!seen.add(e.getId()) || e.getStatus() != ContentStatus.PUBLISHED || !e.getChapter().isVisibleToStudents()) {
                continue;
            }
            boolean due = !attempt.getSubmittedAt().isAfter(dueBefore);
            attempt.getAnswers().stream()
                    .sorted(Comparator.comparing(a -> a.getQuestion().getPosition()))
                    .map(ExerciseService::toAnswerResult)
                    .filter(a -> Boolean.FALSE.equals(a.correct()))
                    .forEach(a -> mistakes.add(new MistakeDto(e.getId(), e.getTitle(), e.getChapter().getId(), e.getChapter().getTitle(),
                            attempt.getId(), attempt.getSubmittedAt(), due, hintOf(e, a.questionId()), a)));
        }
        mistakes.sort(Comparator.comparing(MistakeDto::due).reversed().thenComparing(MistakeDto::answeredAt));
        return mistakes;
    }

    private static String hintOf(Exercise e, Long questionId) {
        return e.getQuestions().stream().filter(q -> q.getId().equals(questionId)).map(ExerciseQuestion::getHint)
                .findFirst().orElse(null);
    }

    // ------------------------------------------------------------------ manual correction

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public PageResponse<CorrectionQueueItemDto> correctionQueue(Pageable pageable) {
        UserProfile me = currentUserService.require();
        Long teacherId = currentUserService.isAdmin() ? null : me.getId();
        return PageResponse.of(attemptRepository.findAwaitingCorrection(teacherId, pageable).map(a ->
                new CorrectionQueueItemDto(a.getId(), a.getExercise().getId(), a.getExercise().getTitle(),
                        ContentMapper.context(a.getExercise().getChapter()), a.getStudent().getFullName(), a.getSubmittedAt(),
                        (int) a.getAnswers().stream().filter(ExerciseAnswer::awaitingCorrection).count())));
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public long countAwaitingCorrection(UserProfile teacher) {
        return attemptRepository.findAwaitingCorrection(currentUserService.isAdmin() ? null : teacher.getId(),
                Pageable.ofSize(1)).getTotalElements();
    }

    /** Grades (or re-grades) one answer. The attempt becomes GRADED once no TEXT answer is left uncorrected. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public AttemptResultDto correct(Long attemptId, Long questionId, BigDecimal points, String comment) {
        UserProfile me = currentUserService.require();
        ExerciseAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new NotFoundException("Attempt", attemptId));
        accessPolicy.assertCanEditChapter(attempt.getExercise().getChapter(), me);
        ExerciseAnswer answer = attempt.getAnswers().stream().filter(a -> a.getQuestion().getId().equals(questionId))
                .findFirst().orElseThrow(() -> new NotFoundException("Answer to question", questionId));
        if (points.compareTo(answer.getQuestion().getPoints()) > 0) {
            throw BusinessException.badRequest("Au maximum " + answer.getQuestion().getPoints().stripTrailingZeros().toPlainString()
                    + " points pour cette question");
        }
        ExerciseCorrection correction = answer.getCorrection();
        if (correction == null) {
            correction = new ExerciseCorrection();
            correction.setAnswer(answer);
            answer.setCorrection(correction);
        }
        correction.setCorrector(userProfileRepository.getReferenceById(me.getId()));
        correction.setPoints(points);
        correction.setComment(StringUtils.hasText(comment) ? comment.trim() : null);

        boolean wasPending = attempt.getStatus() == AttemptStatus.SUBMITTED;
        if (attempt.getAnswers().stream().noneMatch(ExerciseAnswer::awaitingCorrection)) {
            attempt.setStatus(AttemptStatus.GRADED);
        }
        rescore(attempt);
        attemptRepository.saveAndFlush(attempt);
        if (wasPending && attempt.getStatus() == AttemptStatus.GRADED) {
            progressService.refresh(attempt.getStudent(), attempt.getExercise().getChapter().getCurriculum(), null);
            notificationService.notify(attempt.getStudent(), NotificationType.CONTENT, "Exercice corrigé",
                    "Vos réponses à « " + attempt.getExercise().getTitle() + " » ont été corrigées.",
                    "/student/exercise-attempts/" + attempt.getId());
        }
        return toResult(attempt);
    }

    // ------------------------------------------------------------------ helpers

    private void apply(Exercise e, ExerciseRequest r) {
        e.setTitle(r.title().trim());
        e.setInstructions(StringUtils.hasText(r.instructions()) ? r.instructions().trim() : null);
        e.setDifficulty(r.difficulty());
        int position = 1;
        for (QuestionInput in : r.questions()) {
            ExerciseQuestion q = new ExerciseQuestion();
            q.setExercise(e);
            authoring.applyBase(q, in, position++);
            q.setExpectedText(in.type() == QuestionType.TEXT && StringUtils.hasText(in.expectedText())
                    ? in.expectedText().trim() : null);
            q.setHint(StringUtils.hasText(in.hint()) ? in.hint().trim() : null);
            if (in.type().hasOptions() && in.options() != null) {
                int optionPosition = 1;
                for (OptionInput oi : in.options()) {
                    ExerciseOption o = new ExerciseOption();
                    o.setQuestion(q);
                    authoring.applyOption(o, oi, optionPosition++);
                    q.getOptions().add(o);
                }
            }
            e.getQuestions().add(q);
        }
    }

    private static void rescore(ExerciseAttempt attempt) {
        attempt.setScore(attempt.getAnswers().stream().map(ExerciseAnswer::effectivePoints)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        attempt.setMaxScore(maxScore(attempt.getExercise()));
    }

    private static BigDecimal maxScore(Exercise e) {
        return e.getQuestions().stream().map(ExerciseQuestion::getPoints).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private Exercise find(Long id) {
        Exercise e = exerciseRepository.findById(id).orElseThrow(() -> new NotFoundException("Exercise", id));
        if (e.getChapter().isDeleted()) {
            throw new NotFoundException("Exercise", id);
        }
        return e;
    }

    private Exercise findEditable(Long id) {
        Exercise e = find(id);
        accessPolicy.assertCanEditChapter(e.getChapter(), currentUserService.require());
        return e;
    }

    private Exercise findPublishedFor(Long id, UserProfile me) {
        Exercise e = find(id);
        accessPolicy.assertCanStudyChapter(e.getChapter(), me);
        if (e.getStatus() != ContentStatus.PUBLISHED && !accessPolicy.canEditCurriculum(e.getChapter().getCurriculum(), me)) {
            throw new NotFoundException("Exercise", id);
        }
        return e;
    }

    private ExerciseDto toDto(Exercise e) {
        long attempts = e.getId() == null ? 0 : attemptRepository.countByExerciseId(e.getId());
        return new ExerciseDto(e.getId(), e.getChapter().getId(), e.getTitle(), e.getInstructions(), e.getDifficulty(),
                e.getPosition(), e.getStatus(), e.getReviewComment(), attempts > 0, attempts,
                e.getQuestions().stream().map(QuestionMapper::toDto).toList(), e.getUpdatedAt());
    }

    static AttemptSummaryDto toSummary(ExerciseAttempt a) {
        return new AttemptSummaryDto(a.getId(), "EXERCISE", a.getExercise().getId(), a.getExercise().getTitle(),
                a.getExercise().getChapter().getId(), a.getExercise().getChapter().getTitle(), 0, a.getStatus(),
                a.getScore(), a.getMaxScore(), percent(a.getScore(), a.getMaxScore()), null, a.getSubmittedAt());
    }

    /** Exercise results always show corrections: practice is the point. */
    private static AttemptResultDto toResult(ExerciseAttempt a) {
        List<AnswerResultDto> answers = a.getAnswers().stream()
                .sorted(Comparator.comparing(x -> x.getQuestion().getPosition()))
                .map(ExerciseService::toAnswerResult).toList();
        return new AttemptResultDto(a.getId(), "EXERCISE", a.getExercise().getId(), a.getExercise().getTitle(),
                a.getExercise().getChapter().getId(), a.getStudent().getFullName(), 0, a.getStatus(), a.getScore(),
                a.getMaxScore(), percent(a.getScore(), a.getMaxScore()), null, a.getStartedAt(), a.getSubmittedAt(), true,
                answers);
    }

    private static AnswerResultDto toAnswerResult(ExerciseAnswer x) {
        ExerciseQuestion q = x.getQuestion();
        ExerciseCorrection c = x.getCorrection();
        Boolean correct = c != null ? Boolean.valueOf(c.getPoints().compareTo(q.getPoints()) >= 0) : x.getAutoCorrect();
        return new AnswerResultDto(q.getId(), x.getId(), q.getPosition(), q.getType(), q.getPrompt(),
                x.getSelectedOptionIds(), x.getAnswerNumeric(), x.getAnswerText(), correct,
                x.awaitingCorrection() ? null : x.effectivePoints(), q.getPoints(), x.awaitingCorrection(),
                c == null ? null : c.getComment(), QuestionMapper.expectedAnswer(q), q.getExplanation(),
                QuestionMapper.options(q, true));
    }

    static Integer percent(BigDecimal score, BigDecimal max) {
        if (score == null || max == null || max.signum() == 0) {
            return null;
        }
        return score.multiply(BigDecimal.valueOf(100)).divide(max, 0, RoundingMode.HALF_UP).intValue();
    }
}
