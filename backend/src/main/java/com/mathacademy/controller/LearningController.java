package com.mathacademy.controller;

import com.mathacademy.dto.AccessUrlDto;
import com.mathacademy.dto.AttemptResultDto;
import com.mathacademy.dto.AttemptSummaryDto;
import com.mathacademy.dto.DiscussionPostRequest;
import com.mathacademy.dto.ExamPracticeDto;
import com.mathacademy.dto.ExamRevisionItemDto;
import com.mathacademy.dto.ExamScoresRequest;
import com.mathacademy.dto.ExerciseForStudentDto;
import com.mathacademy.dto.LearningCurriculumDto;
import com.mathacademy.dto.LessonQuestionDto;
import com.mathacademy.dto.ChapterViewDto;
import com.mathacademy.dto.ExamSummaryDto;
import com.mathacademy.dto.LessonViewDto;
import com.mathacademy.dto.ProgressDto;
import com.mathacademy.dto.QuizAttemptStartDto;
import com.mathacademy.dto.SubmitAnswersRequest;
import com.mathacademy.service.DiscussionService;
import com.mathacademy.service.ExamService;
import com.mathacademy.service.ExerciseService;
import com.mathacademy.service.LearningService;
import com.mathacademy.service.SeriesService;
import com.mathacademy.service.QuizService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Studying published content. Access is checked per curriculum and lesson in {@code AccessPolicy}. */
@RestController
@RequestMapping("/api/learning")
@RequiredArgsConstructor
public class LearningController {

    private final LearningService learningService;
    private final ExerciseService exerciseService;
    private final QuizService quizService;
    private final ExamService examService;
    private final DiscussionService discussionService;
    private final SeriesService seriesService;

    @GetMapping("/curricula/{id}")
    public LearningCurriculumDto curriculum(@PathVariable Long id) {
        return learningService.curriculum(id);
    }

    /** A chapter: courses and lessons, quizzes, exercises, series, tips and the exam papers that cover it. */
    @GetMapping("/chapters/{id}")
    public ChapterViewDto chapter(@PathVariable Long id) {
        return learningService.chapter(id);
    }

    /** Published contrôles of a semester. */
    @GetMapping("/semesters/{id}/controls")
    public List<ExamSummaryDto> controls(@PathVariable Long id) {
        return examService.semesterControls(id);
    }

    @GetMapping("/series/{id}/statement-url")
    public AccessUrlDto seriesStatement(@PathVariable Long id) {
        return seriesService.accessUrl(id, SeriesService.Part.STATEMENT);
    }

    @GetMapping("/series/{id}/solution-url")
    public AccessUrlDto seriesSolution(@PathVariable Long id) {
        return seriesService.accessUrl(id, SeriesService.Part.SOLUTION);
    }

    @GetMapping("/series/{id}/video-url")
    public AccessUrlDto seriesVideo(@PathVariable Long id) {
        return seriesService.accessUrl(id, SeriesService.Part.VIDEO);
    }

    @GetMapping("/lessons/{id}")
    public LessonViewDto lesson(@PathVariable Long id) {
        return learningService.lesson(id);
    }

    @PostMapping("/lessons/{id}/complete")
    public ProgressDto complete(@PathVariable Long id) {
        return learningService.complete(id);
    }

    @GetMapping("/results")
    public List<AttemptSummaryDto> myResults() {
        return learningService.myResults();
    }

    // ---- past exams (files need an ACTIVE / COMPLETED enrollment)
    @GetMapping("/exams/{id}/subject-url")
    public AccessUrlDto examSubject(@PathVariable Long id) {
        return examService.accessUrl(id, ExamService.Part.SUBJECT);
    }

    @GetMapping("/exams/{id}/solution-url")
    public AccessUrlDto examSolution(@PathVariable Long id) {
        return examService.accessUrl(id, ExamService.Part.SOLUTION);
    }

    @GetMapping("/exams/{id}/video-url")
    public AccessUrlDto examVideo(@PathVariable Long id) {
        return examService.accessUrl(id, ExamService.Part.VIDEO);
    }

    // ---- exam practice: exercises by chapter and timed mock exams
    @GetMapping("/exams/{id}")
    public ExamPracticeDto exam(@PathVariable Long id) {
        return examService.practice(id);
    }

    @GetMapping("/curricula/{id}/exam-exercises")
    public List<ExamRevisionItemDto> examExercises(@PathVariable Long id) {
        return examService.revision(id);
    }

    @PostMapping("/exams/{id}/sessions")
    public ExamPracticeDto startExam(@PathVariable Long id) {
        return examService.startSession(id);
    }

    @PostMapping("/exam-sessions/{id}/finish")
    public ExamPracticeDto finishExam(@PathVariable Long id) {
        return examService.finishSession(id);
    }

    @PutMapping("/exam-sessions/{id}/scores")
    public ExamPracticeDto scoreExam(@PathVariable Long id, @Valid @RequestBody ExamScoresRequest request) {
        return examService.scoreSession(id, request.scores());
    }

    // ---- questions and answers under a lesson
    @GetMapping("/lessons/{id}/questions")
    public List<LessonQuestionDto> questions(@PathVariable Long id) {
        return discussionService.forLesson(id);
    }

    @PostMapping("/lessons/{id}/questions")
    @ResponseStatus(HttpStatus.CREATED)
    public LessonQuestionDto ask(@PathVariable Long id, @Valid @RequestBody DiscussionPostRequest request) {
        return discussionService.ask(id, request.body());
    }

    @PostMapping("/questions/{id}/answers")
    @ResponseStatus(HttpStatus.CREATED)
    public LessonQuestionDto answer(@PathVariable Long id, @Valid @RequestBody DiscussionPostRequest request) {
        return discussionService.answer(id, request.body());
    }

    @DeleteMapping("/questions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteQuestion(@PathVariable Long id) {
        discussionService.deleteQuestion(id);
    }

    @DeleteMapping("/answers/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAnswer(@PathVariable Long id) {
        discussionService.deleteAnswer(id);
    }

    // ---- exercises
    @GetMapping("/exercises/{id}")
    public ExerciseForStudentDto exercise(@PathVariable Long id) {
        return exerciseService.forStudent(id);
    }

    @PostMapping("/exercises/{id}/attempts")
    public AttemptResultDto submitExercise(@PathVariable Long id, @Valid @RequestBody SubmitAnswersRequest request) {
        return exerciseService.submitAttempt(id, request.answers());
    }

    @GetMapping("/exercise-attempts/{id}")
    public AttemptResultDto exerciseAttempt(@PathVariable Long id) {
        return exerciseService.attempt(id);
    }

    // ---- quizzes
    @PostMapping("/quizzes/{id}/attempts")
    public QuizAttemptStartDto startQuiz(@PathVariable Long id) {
        return quizService.start(id);
    }

    @PostMapping("/quiz-attempts/{id}/submit")
    public AttemptResultDto submitQuiz(@PathVariable Long id, @Valid @RequestBody SubmitAnswersRequest request) {
        return quizService.submit(id, request.answers());
    }

    @GetMapping("/quiz-attempts/{id}")
    public AttemptResultDto quizAttempt(@PathVariable Long id) {
        return quizService.attempt(id);
    }
}
