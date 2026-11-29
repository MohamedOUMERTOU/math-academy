package com.mathacademy.service;

import com.mathacademy.dto.AssessmentStatsDto;
import com.mathacademy.dto.AssessmentStatsDto.OptionStats;
import com.mathacademy.dto.AssessmentStatsDto.QuestionStats;
import com.mathacademy.entity.Exercise;
import com.mathacademy.entity.ExerciseAnswer;
import com.mathacademy.entity.ExerciseAttempt;
import com.mathacademy.entity.OptionBase;
import com.mathacademy.entity.QuestionBase;
import com.mathacademy.entity.Quiz;
import com.mathacademy.entity.QuizAttempt;
import com.mathacademy.entity.QuizResponse;
import com.mathacademy.enums.AttemptStatus;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.repository.ExerciseAttemptRepository;
import com.mathacademy.repository.ExerciseRepository;
import com.mathacademy.repository.QuizAttemptRepository;
import com.mathacademy.repository.QuizRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Question-by-question results of a quiz or exercise, for its teacher (or an admin). */
@Service
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
public class AssessmentStatsService {

    private static final Set<AttemptStatus> FINISHED_QUIZ = EnumSet.of(AttemptStatus.SUBMITTED, AttemptStatus.EXPIRED);

    private final QuizRepository quizRepository;
    private final ExerciseRepository exerciseRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final ExerciseAttemptRepository exerciseAttemptRepository;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;

    /** What one student answered to one question, reduced to what the statistics need. */
    private record Answer(List<Long> selected, BigDecimal points, boolean pending) {
    }

    @Transactional(readOnly = true)
    public AssessmentStatsDto quiz(Long quizId) {
        Quiz quiz = quizRepository.findById(quizId).orElseThrow(() -> new NotFoundException("Quiz", quizId));
        accessPolicy.assertCanEditChapter(quiz.getChapter(), currentUserService.require());
        List<QuizAttempt> attempts = quizAttemptRepository
                .findByQuizIdAndStatusInOrderByStudentIdAscAttemptNumberAsc(quizId, FINISHED_QUIZ);

        Map<Long, QuizAttempt> first = new LinkedHashMap<>();
        Map<Long, Boolean> passed = new HashMap<>();
        for (QuizAttempt a : attempts) {
            Long student = a.getStudent().getId();
            first.putIfAbsent(student, a);
            passed.merge(student, ProgressService.passed(a), Boolean::logicalOr);
        }
        Map<Long, List<Answer>> byQuestion = new HashMap<>();
        for (QuizAttempt a : first.values()) {
            for (QuizResponse r : a.getResponses()) {
                byQuestion.computeIfAbsent(r.getQuestion().getId(), k -> new ArrayList<>())
                        .add(new Answer(r.getSelectedOptionIds(), r.getPoints(), false));
            }
        }
        Integer average = average(first.values().stream().map(a -> ExerciseService.percent(a.getScore(), a.getMaxScore())).toList());
        return build("QUIZ", quiz.getId(), quiz.getTitle(), quiz.getChapter().getId(), quiz.getChapter().getTitle(),
                first.size(), attempts.size(), average, passed, quiz.getQuestions(), byQuestion);
    }

    @Transactional(readOnly = true)
    public AssessmentStatsDto exercise(Long exerciseId) {
        Exercise exercise = exerciseRepository.findById(exerciseId)
                .orElseThrow(() -> new NotFoundException("Exercise", exerciseId));
        accessPolicy.assertCanEditChapter(exercise.getChapter(), currentUserService.require());
        List<ExerciseAttempt> attempts = exerciseAttemptRepository.findByExerciseIdAndSubmittedAtNotNullOrderBySubmittedAtAsc(exerciseId);

        Map<Long, ExerciseAttempt> first = new LinkedHashMap<>();
        Map<Long, Boolean> passed = new HashMap<>();
        for (ExerciseAttempt a : attempts) {
            Long student = a.getStudent().getId();
            first.putIfAbsent(student, a);
            passed.merge(student, a.getStatus() == AttemptStatus.GRADED && ProgressService.passed(a), Boolean::logicalOr);
        }
        Map<Long, List<Answer>> byQuestion = new HashMap<>();
        for (ExerciseAttempt a : first.values()) {
            for (ExerciseAnswer ans : a.getAnswers()) {
                byQuestion.computeIfAbsent(ans.getQuestion().getId(), k -> new ArrayList<>())
                        .add(new Answer(ans.getSelectedOptionIds(), ans.effectivePoints(), ans.awaitingCorrection()));
            }
        }
        Integer average = average(first.values().stream()
                .filter(a -> a.getStatus() == AttemptStatus.GRADED)
                .map(a -> ExerciseService.percent(a.getScore(), a.getMaxScore())).toList());
        return build("EXERCISE", exercise.getId(), exercise.getTitle(), exercise.getChapter().getId(),
                exercise.getChapter().getTitle(), first.size(), attempts.size(), average, passed, exercise.getQuestions(),
                byQuestion);
    }

    private static AssessmentStatsDto build(String kind, Long id, String title, Long lessonId, String lessonTitle,
                                            int students, int attempts, Integer average, Map<Long, Boolean> passed,
                                            List<? extends QuestionBase> questions, Map<Long, List<Answer>> byQuestion) {
        int passedStudents = (int) passed.values().stream().filter(Boolean::booleanValue).count();
        List<QuestionStats> stats = questions.stream()
                .map(q -> questionStats(q, byQuestion.getOrDefault(q.getId(), List.of())))
                .toList();
        return new AssessmentStatsDto(kind, id, title, lessonId, lessonTitle, students, attempts, average,
                passedStudents, pct(passedStudents, students), stats);
    }

    private static QuestionStats questionStats(QuestionBase q, List<Answer> answers) {
        List<Answer> graded = answers.stream().filter(a -> !a.pending()).toList();
        int pending = answers.size() - graded.size();
        BigDecimal max = q.getPoints();
        int correct = (int) graded.stream()
                .filter(a -> a.points() != null && max != null && a.points().compareTo(max) >= 0 && max.signum() > 0)
                .count();
        Integer averagePoints = max == null || max.signum() == 0 || graded.isEmpty() ? null
                : graded.stream().map(a -> a.points() == null ? BigDecimal.ZERO : a.points())
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                        .multiply(BigDecimal.valueOf(100))
                        .divide(max.multiply(BigDecimal.valueOf(graded.size())), 0, RoundingMode.HALF_UP).intValue();

        List<OptionStats> options = List.of();
        if (q.getType().hasOptions()) {
            Map<Long, Long> chosen = answers.stream()
                    .flatMap(a -> a.selected() == null ? Stream.<Long>empty() : a.selected().stream())
                    .filter(Objects::nonNull)
                    .collect(Collectors.groupingBy(o -> o, Collectors.counting()));
            List<OptionStats> list = new ArrayList<>();
            for (OptionBase o : q.getOptions()) {
                int n = chosen.getOrDefault(o.getId(), 0L).intValue();
                list.add(new OptionStats(o.getId(), o.getLabel(), o.isCorrect(), n, pct(n, answers.size())));
            }
            options = list;
        }
        return new QuestionStats(q.getId(), q.getPosition(), q.getType(), q.getPrompt(), max, graded.size(), correct,
                graded.isEmpty() ? null : pct(correct, graded.size()), averagePoints, pending, options);
    }

    private static Integer average(Collection<Integer> values) {
        List<Integer> known = values.stream().filter(Objects::nonNull).toList();
        return known.isEmpty() ? null : (int) Math.round(known.stream().mapToInt(Integer::intValue).average().orElse(0));
    }

    private static int pct(int part, int whole) {
        return whole == 0 ? 0 : Math.round(part * 100f / whole);
    }
}
