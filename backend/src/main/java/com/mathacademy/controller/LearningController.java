package com.mathacademy.controller;

import com.mathacademy.dto.AccessUrlDto;
import com.mathacademy.dto.AttemptResultDto;
import com.mathacademy.dto.AttemptSummaryDto;
import com.mathacademy.dto.ExerciseForStudentDto;
import com.mathacademy.dto.LearningCurriculumDto;
import com.mathacademy.dto.LessonViewDto;
import com.mathacademy.dto.ProgressDto;
import com.mathacademy.dto.QuizAttemptStartDto;
import com.mathacademy.dto.SubmitAnswersRequest;
import com.mathacademy.service.ExamService;
import com.mathacademy.service.ExerciseService;
import com.mathacademy.service.LearningService;
import com.mathacademy.service.QuizService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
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

    @GetMapping("/curricula/{id}")
    public LearningCurriculumDto curriculum(@PathVariable Long id) {
        return learningService.curriculum(id);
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
