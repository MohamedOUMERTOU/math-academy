package com.mathacademy.service;

import com.mathacademy.dto.AnswerInput;
import com.mathacademy.dto.AnswerResultDto;
import com.mathacademy.dto.AttemptResultDto;
import com.mathacademy.dto.AttemptSummaryDto;
import com.mathacademy.dto.OptionInput;
import com.mathacademy.dto.QuestionInput;
import com.mathacademy.dto.QuizAttemptStartDto;
import com.mathacademy.dto.QuizDto;
import com.mathacademy.dto.QuizRequest;
import com.mathacademy.dto.QuizSummaryDto;
import com.mathacademy.dto.StudentQuestionDto;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.Quiz;
import com.mathacademy.entity.QuizAttempt;
import com.mathacademy.entity.QuizOption;
import com.mathacademy.entity.QuizQuestion;
import com.mathacademy.entity.QuizResponse;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.AnswerVisibility;
import com.mathacademy.enums.AttemptStatus;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.ForbiddenException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.QuestionMapper;
import com.mathacademy.repository.QuizAttemptRepository;
import com.mathacademy.repository.QuizRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Random;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Timed quizzes, scored automatically. The deadline is fixed on the server when an attempt starts; a submission
 * arriving after it (plus {@value #GRACE_SECONDS}s of grace) is recorded as EXPIRED with a score of 0.
 * Correct answers are shown according to {@link AnswerVisibility}.
 */
@Service
@RequiredArgsConstructor
public class QuizService {

    static final long GRACE_SECONDS = 30;
    private static final Set<AttemptStatus> FINISHED = EnumSet.of(AttemptStatus.SUBMITTED, AttemptStatus.EXPIRED);

    private final QuizRepository quizRepository;
    private final QuizAttemptRepository attemptRepository;
    private final UserProfileRepository userProfileRepository;
    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final QuestionAuthoring authoring;
    private final AnswerGrader grader;
    private final PublicationWorkflow workflow;
    private final AuditService auditService;
    private final ProgressService progressService;

    // ------------------------------------------------------------------ teacher authoring

    @Transactional(readOnly = true)
    public List<QuizDto> forChapter(Long chapterId) {
        return quizRepository.findByChapterIdOrderByPositionAscIdAsc(chapterId).stream().map(this::toDto).toList();
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public QuizDto create(Long chapterId, QuizRequest request) {
        UserProfile me = currentUserService.require();
        Chapter chapter = curriculumService.findChapter(chapterId);
        accessPolicy.assertCanEditChapter(chapter, me);
        authoring.validate(request.questions(), false);
        Quiz q = new Quiz();
        q.setChapter(chapter);
        q.setAuthor(userProfileRepository.getReferenceById(me.getId()));
        q.setPosition(quizRepository.maxPosition(chapterId) + 1);
        q.setStatus(ContentStatus.DRAFT);
        apply(q, request);
        quizRepository.saveAndFlush(q);
        return toDto(q);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public QuizDto update(Long id, QuizRequest request) {
        Quiz q = findEditable(id);
        if (q.getStatus() == ContentStatus.PENDING) {
            throw BusinessException.conflict("Ce quiz est en cours de validation. Retirez-le pour le modifier.");
        }
        if (attemptRepository.countByQuizId(id) > 0) {
            throw BusinessException.conflict("Des élèves ont déjà passé ce quiz : archivez-le et créez-en un nouveau");
        }
        authoring.validate(request.questions(), false);
        q.getQuestions().clear();
        quizRepository.flush();
        apply(q, request);
        q.setStatus(ContentStatus.DRAFT);
        quizRepository.saveAndFlush(q);
        return toDto(q);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public QuizDto submit(Long id) {
        Quiz q = findEditable(id);
        workflow.submit(q, currentUserService.require());
        return toDto(q);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public QuizDto withdraw(Long id) {
        Quiz q = findEditable(id);
        workflow.withdraw(q);
        return toDto(q);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public void delete(Long id) {
        Quiz q = findEditable(id);
        if (attemptRepository.countByQuizId(id) > 0) {
            q.setStatus(ContentStatus.ARCHIVED);
            auditService.record("QUIZ_ARCHIVED", "Quiz", id, Map.of("title", q.getTitle()));
        } else {
            q.markDeleted();
            auditService.record("QUIZ_DELETED", "Quiz", id, Map.of("title", q.getTitle()));
        }
    }

    // ------------------------------------------------------------------ admin review

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public QuizDto get(Long id) {
        return toDto(find(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public QuizDto approve(Long id) {
        Quiz q = find(id);
        workflow.approve(q, currentUserService.require());
        return toDto(q);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public QuizDto reject(Long id, String comment) {
        Quiz q = find(id);
        workflow.reject(q, currentUserService.require(), comment);
        return toDto(q);
    }

    @Transactional(readOnly = true)
    public List<Quiz> pending() {
        return quizRepository.findByStatus(ContentStatus.PENDING, Pageable.unpaged()).getContent();
    }

    // ------------------------------------------------------------------ student

    @Transactional(readOnly = true)
    public List<QuizSummaryDto> summaries(Long chapterId, UserProfile student) {
        return quizRepository.findByChapterIdAndStatusOrderByPositionAscIdAsc(chapterId, ContentStatus.PUBLISHED).stream()
                .map(q -> {
                    List<QuizAttempt> attempts = attemptRepository.findByQuizIdAndStudentIdOrderByAttemptNumberAsc(
                            q.getId(), student.getId());
                    Integer best = attempts.stream().filter(a -> FINISHED.contains(a.getStatus()))
                            .map(a -> ExerciseService.percent(a.getScore(), a.getMaxScore())).filter(Objects::nonNull)
                            .max(Comparator.naturalOrder()).orElse(null);
                    Long running = attempts.stream().filter(a -> a.getStatus() == AttemptStatus.IN_PROGRESS)
                            .map(QuizAttempt::getId).findFirst().orElse(null);
                    return new QuizSummaryDto(q.getId(), q.getTitle(), q.getDescription(), q.getTimeLimitMinutes(),
                            q.getQuestions().size(), q.getMaxAttempts(), attempts.size(), best,
                            best == null ? null : best >= q.getPassingScorePct(), running);
                }).toList();
    }

    /** Starts a new attempt, or resumes the running one if its deadline has not passed. */
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public QuizAttemptStartDto start(Long quizId) {
        UserProfile me = currentUserService.require();
        Quiz quiz = findPublishedFor(quizId, me);
        Instant now = Instant.now();
        QuizAttempt running = attemptRepository.findFirstByQuizIdAndStudentIdAndStatus(quizId, me.getId(),
                AttemptStatus.IN_PROGRESS).orElse(null);
        if (running != null) {
            if (!running.isPastDeadline(now, GRACE_SECONDS)) {
                return toStart(running);
            }
            expire(running, now);
        }
        int used = attemptRepository.findByQuizIdAndStudentIdOrderByAttemptNumberAsc(quizId, me.getId()).size();
        if (used >= quiz.getMaxAttempts()) {
            throw BusinessException.badRequest("Vous n'avez plus de tentative pour ce quiz");
        }
        QuizAttempt attempt = new QuizAttempt();
        attempt.setQuiz(quiz);
        attempt.setStudent(me);
        attempt.setAttemptNumber(used + 1);
        attempt.setStatus(AttemptStatus.IN_PROGRESS);
        attempt.setStartedAt(now);
        attempt.setDeadlineAt(quiz.getTimeLimitMinutes() == null ? null
                : now.plus(Duration.ofMinutes(quiz.getTimeLimitMinutes())));
        attempt.setMaxScore(maxScore(quiz));
        attemptRepository.saveAndFlush(attempt);
        return toStart(attempt);
    }

    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public AttemptResultDto submit(Long attemptId, List<AnswerInput> answers) {
        UserProfile me = currentUserService.require();
        QuizAttempt attempt = attemptRepository.findById(attemptId).orElseThrow(() -> new NotFoundException("Attempt", attemptId));
        if (!attempt.getStudent().getId().equals(me.getId())) {
            throw new ForbiddenException("Cette tentative ne vous appartient pas");
        }
        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
            throw BusinessException.conflict("Cette tentative a déjà été envoyée");
        }
        Instant now = Instant.now();
        if (attempt.isPastDeadline(now, GRACE_SECONDS)) {
            expire(attempt, now);
            return toResult(attempt, me);
        }
        Map<Long, AnswerInput> byQuestion = answers.stream()
                .collect(Collectors.toMap(AnswerInput::questionId, Function.identity(), (a, b) -> b));
        BigDecimal score = BigDecimal.ZERO;
        for (QuizQuestion q : attempt.getQuiz().getQuestions()) {
            AnswerInput in = byQuestion.get(q.getId());
            QuizResponse r = new QuizResponse();
            r.setAttempt(attempt);
            r.setQuestion(q);
            if (in != null) {
                r.setSelectedOptionIds(in.selectedOptionIds() == null ? List.of() : List.copyOf(in.selectedOptionIds()));
                r.setAnswerNumeric(in.numeric());
                r.setAnswerExpression(StringUtils.hasText(in.text()) ? in.text().trim() : null);
            }
            AnswerGrader.Grade grade = grader.grade(q, r.getSelectedOptionIds(), r.getAnswerNumeric(), r.getAnswerExpression());
            r.setCorrect(Boolean.TRUE.equals(grade.correct()));
            r.setPoints(grade.points() == null ? BigDecimal.ZERO : grade.points());
            score = score.add(r.getPoints());
            attempt.getResponses().add(r);
        }
        attempt.setStatus(AttemptStatus.SUBMITTED);
        attempt.setSubmittedAt(now);
        attempt.setScore(score);
        attempt.setMaxScore(maxScore(attempt.getQuiz()));
        attemptRepository.saveAndFlush(attempt);
        progressService.refresh(me, attempt.getQuiz().getChapter().getCurriculum(), null);
        return toResult(attempt, me);
    }

    @Transactional(readOnly = true)
    public AttemptResultDto attempt(Long attemptId) {
        UserProfile me = currentUserService.require();
        QuizAttempt attempt = attemptRepository.findById(attemptId).orElseThrow(() -> new NotFoundException("Attempt", attemptId));
        boolean owner = attempt.getStudent().getId().equals(me.getId());
        if (!owner && !accessPolicy.canEditCurriculum(attempt.getQuiz().getChapter().getCurriculum(), me)) {
            throw new ForbiddenException("Cette tentative ne vous appartient pas");
        }
        if (attempt.getStatus() == AttemptStatus.IN_PROGRESS) {
            throw BusinessException.badRequest("Cette tentative est encore en cours");
        }
        return toResult(attempt, owner ? me : null);
    }

    @Transactional(readOnly = true)
    public List<AttemptSummaryDto> recentAttempts(UserProfile student) {
        return attemptRepository.findByStudentIdAndStatusIn(student.getId(), FINISHED,
                        PageRequest.of(0, 50, Sort.by(Sort.Direction.DESC, "submittedAt")))
                .map(QuizService::toSummary).getContent();
    }

    @Transactional(readOnly = true)
    public List<QuizAttempt> finishedAttempts(UserProfile student) {
        return attemptRepository.findByStudentIdAndStatusIn(student.getId(), FINISHED);
    }

    // ------------------------------------------------------------------ helpers

    private void apply(Quiz q, QuizRequest r) {
        q.setTitle(r.title().trim());
        q.setDescription(StringUtils.hasText(r.description()) ? r.description().trim() : null);
        q.setTimeLimitMinutes(r.timeLimitMinutes());
        q.setMaxAttempts(r.maxAttempts());
        q.setPassingScorePct(r.passingScorePct());
        q.setShowAnswers(r.showAnswers());
        q.setShuffleQuestions(r.shuffleQuestions());
        int position = 1;
        for (QuestionInput in : r.questions()) {
            QuizQuestion question = new QuizQuestion();
            question.setQuiz(q);
            authoring.applyBase(question, in, position++);
            if (in.type().hasOptions() && in.options() != null) {
                int optionPosition = 1;
                for (OptionInput oi : in.options()) {
                    QuizOption o = new QuizOption();
                    o.setQuestion(question);
                    authoring.applyOption(o, oi, optionPosition++);
                    question.getOptions().add(o);
                }
            }
            q.getQuestions().add(question);
        }
    }

    private static void expire(QuizAttempt attempt, Instant now) {
        attempt.setStatus(AttemptStatus.EXPIRED);
        attempt.setSubmittedAt(now);
        attempt.setScore(BigDecimal.ZERO);
    }

    private static BigDecimal maxScore(Quiz q) {
        return q.getQuestions().stream().map(QuizQuestion::getPoints).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private QuizAttemptStartDto toStart(QuizAttempt a) {
        Quiz quiz = a.getQuiz();
        List<QuizQuestion> questions = new ArrayList<>(quiz.getQuestions());
        if (quiz.isShuffleQuestions()) {
            Collections.shuffle(questions, new Random(a.getId())); // stable order for the same attempt
        }
        List<StudentQuestionDto> dtos = questions.stream().map(QuestionMapper::toStudent).toList();
        return new QuizAttemptStartDto(a.getId(), a.getAttemptNumber(), quiz.getId(), quiz.getTitle(), quiz.getDescription(),
                quiz.getTimeLimitMinutes(), a.getStartedAt(), a.getDeadlineAt(), dtos);
    }

    /** {@code student}: the viewing student (visibility rules apply), or null for the teacher / admin (always visible). */
    private AttemptResultDto toResult(QuizAttempt a, UserProfile student) {
        Quiz quiz = a.getQuiz();
        boolean visible = student == null || switch (quiz.getShowAnswers()) {
            case AFTER_SUBMIT -> true;
            case AFTER_LAST_ATTEMPT -> attemptRepository.findByQuizIdAndStudentIdOrderByAttemptNumberAsc(quiz.getId(),
                    student.getId()).stream().filter(x -> FINISHED.contains(x.getStatus())).count() >= quiz.getMaxAttempts();
            case NEVER -> false;
        };
        Map<Long, QuizResponse> responses = a.getResponses().stream()
                .collect(Collectors.toMap(r -> r.getQuestion().getId(), Function.identity()));
        List<AnswerResultDto> answers = quiz.getQuestions().stream().map(q -> {
            QuizResponse r = responses.get(q.getId());
            return new AnswerResultDto(q.getId(), r == null ? null : r.getId(), q.getPosition(), q.getType(), q.getPrompt(),
                    r == null ? List.of() : r.getSelectedOptionIds(), r == null ? null : r.getAnswerNumeric(),
                    r == null ? null : r.getAnswerExpression(), r != null && r.isCorrect(),
                    r == null ? BigDecimal.ZERO : r.getPoints(), q.getPoints(), false, null,
                    visible ? QuestionMapper.expectedAnswer(q) : null, visible ? q.getExplanation() : null,
                    QuestionMapper.options(q, visible));
        }).toList();
        Integer pct = ExerciseService.percent(a.getScore(), a.getMaxScore());
        return new AttemptResultDto(a.getId(), "QUIZ", quiz.getId(), quiz.getTitle(), quiz.getChapter().getId(),
                a.getStudent().getFullName(), a.getAttemptNumber(), a.getStatus(), a.getScore(), a.getMaxScore(), pct,
                pct == null ? null : pct >= quiz.getPassingScorePct(), a.getStartedAt(), a.getSubmittedAt(), visible, answers);
    }

    static AttemptSummaryDto toSummary(QuizAttempt a) {
        Integer pct = ExerciseService.percent(a.getScore(), a.getMaxScore());
        return new AttemptSummaryDto(a.getId(), "QUIZ", a.getQuiz().getId(), a.getQuiz().getTitle(),
                a.getQuiz().getChapter().getId(), a.getQuiz().getChapter().getTitle(), a.getAttemptNumber(), a.getStatus(),
                a.getScore(), a.getMaxScore(), pct, pct == null ? null : pct >= a.getQuiz().getPassingScorePct(),
                a.getSubmittedAt());
    }

    private Quiz find(Long id) {
        Quiz q = quizRepository.findById(id).orElseThrow(() -> new NotFoundException("Quiz", id));
        if (q.getChapter().isDeleted()) {
            throw new NotFoundException("Quiz", id);
        }
        return q;
    }

    private Quiz findEditable(Long id) {
        Quiz q = find(id);
        accessPolicy.assertCanEditChapter(q.getChapter(), currentUserService.require());
        return q;
    }

    private Quiz findPublishedFor(Long id, UserProfile me) {
        Quiz q = find(id);
        accessPolicy.assertCanStudyChapter(q.getChapter(), me);
        if (q.getStatus() != ContentStatus.PUBLISHED) {
            throw new NotFoundException("Quiz", id);
        }
        return q;
    }

    private QuizDto toDto(Quiz q) {
        long attempts = q.getId() == null ? 0 : attemptRepository.countByQuizId(q.getId());
        return new QuizDto(q.getId(), q.getChapter().getId(), q.getTitle(), q.getDescription(), q.getTimeLimitMinutes(),
                q.getMaxAttempts(), q.getPassingScorePct(), q.getShowAnswers(), q.isShuffleQuestions(), q.getPosition(),
                q.getStatus(), q.getReviewComment(), attempts > 0, attempts,
                q.getQuestions().stream().map(QuestionMapper::toDto).toList(), q.getUpdatedAt());
    }
}
