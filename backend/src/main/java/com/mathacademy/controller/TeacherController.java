package com.mathacademy.controller;

import com.mathacademy.dto.AssessmentStatsDto;
import com.mathacademy.service.AssessmentStatsService;
import com.mathacademy.dto.AssignedCurriculumDto;
import com.mathacademy.dto.AssignedLessonDto;
import com.mathacademy.dto.ChapterSeriesDto;
import com.mathacademy.dto.ChapterTipDto;
import com.mathacademy.dto.ChapterTipRequest;
import com.mathacademy.dto.ChapterWorkspaceDto;
import com.mathacademy.dto.AttemptResultDto;
import com.mathacademy.dto.ContentDraftRequest;
import com.mathacademy.dto.CorrectionQueueItemDto;
import com.mathacademy.dto.CorrectionRequest;
import com.mathacademy.dto.CurriculumRefDto;
import com.mathacademy.dto.ChapterRefDto;
import com.mathacademy.dto.ExamDto;
import com.mathacademy.dto.ExamExercisesRequest;
import com.mathacademy.dto.LessonQuestionDto;
import com.mathacademy.dto.ExamRequest;
import com.mathacademy.dto.ExerciseDto;
import com.mathacademy.dto.ExerciseRequest;
import com.mathacademy.dto.LessonContentDto;
import com.mathacademy.dto.SeriesRequest;
import com.mathacademy.dto.LessonWorkspaceDto;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.dto.QuizDto;
import com.mathacademy.dto.QuizRequest;
import com.mathacademy.dto.ResourceDto;
import com.mathacademy.dto.ResourceLinkRequest;
import com.mathacademy.dto.TeacherDashboardDto;
import com.mathacademy.enums.ExerciseDifficulty;
import com.mathacademy.enums.ResourceRole;
import com.mathacademy.enums.ResourceType;
import com.mathacademy.service.AssignmentService;
import com.mathacademy.service.DashboardService;
import com.mathacademy.service.DiscussionService;
import com.mathacademy.service.ExamService;
import com.mathacademy.service.ExerciseService;
import com.mathacademy.service.LessonContentService;
import com.mathacademy.service.SeriesService;
import com.mathacademy.service.TipService;
import com.mathacademy.service.ChapterWorkspaceService;
import com.mathacademy.service.QuizService;
import com.mathacademy.service.ResourceService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Teacher workspace: assigned lessons only. Every lesson endpoint checks that the caller is the lesson's
 * current teacher (or an admin); the curriculum structure itself is read-only here.
 */
@Validated
@RestController
@RequestMapping("/api/teacher")
@RequiredArgsConstructor
public class TeacherController {

    private final DashboardService dashboardService;
    private final AssignmentService assignmentService;
    private final LessonContentService contentService;
    private final SeriesService seriesService;
    private final TipService tipService;
    private final ChapterWorkspaceService chapterWorkspaceService;
    private final ResourceService resourceService;
    private final ExerciseService exerciseService;
    private final QuizService quizService;
    private final ExamService examService;
    private final DiscussionService discussionService;
    private final AssessmentStatsService statsService;

    @GetMapping("/dashboard")
    public TeacherDashboardDto dashboard() {
        return dashboardService.teacher();
    }

    @GetMapping("/lessons")
    public List<AssignedLessonDto> myLessons() {
        return assignmentService.myLessons();
    }

    /** The caller's programmes with their tree and the state of every lesson. */
    @GetMapping("/assigned-curricula")
    public List<AssignedCurriculumDto> myAssignedCurricula() {
        return assignmentService.myCurricula();
    }

    /** A chapter's lessons, quizzes, exercises, series and tips, with their state. */
    @GetMapping("/chapters/{id}")
    public ChapterWorkspaceDto chapterWorkspace(@PathVariable Long id) {
        return chapterWorkspaceService.workspace(id);
    }

    @GetMapping("/lessons/{id}")
    public LessonWorkspaceDto workspace(@PathVariable Long id) {
        return contentService.workspace(id);
    }

    @PutMapping("/lessons/{id}/draft")
    public LessonWorkspaceDto saveDraft(@PathVariable Long id, @Valid @RequestBody ContentDraftRequest request) {
        return contentService.saveDraft(id, request.bodyMarkdown());
    }

    /** Sets (or replaces) the lesson's summary: an image or a PDF. */
    @PostMapping(value = "/lessons/{id}/summary", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResourceDto uploadSummary(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return resourceService.setLessonFile(id, ResourceRole.SUMMARY, file);
    }

    /** Sets (or replaces) the lesson's mind map: an image or a PDF. */
    @PostMapping(value = "/lessons/{id}/mind-map", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResourceDto uploadMindMap(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return resourceService.setLessonFile(id, ResourceRole.MIND_MAP, file);
    }

    @PostMapping("/lessons/{id}/submit")
    public LessonWorkspaceDto submit(@PathVariable Long id) {
        return contentService.submit(id);
    }

    @PostMapping("/lessons/{id}/withdraw")
    public LessonWorkspaceDto withdraw(@PathVariable Long id) {
        return contentService.withdraw(id);
    }

    @GetMapping("/lessons/{id}/versions")
    public List<LessonContentDto> versions(@PathVariable Long id) {
        return contentService.versions(id);
    }

    // ---- exercise series of a chapter (statement PDF + optional solution PDF / video)

    @PostMapping(value = "/chapters/{id}/series", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ChapterSeriesDto createSeries(@PathVariable Long id,
                                         @RequestParam("title") @Size(max = 200) String title,
                                         @RequestParam(value = "difficulty", required = false) ExerciseDifficulty difficulty,
                                         @RequestParam("statement") MultipartFile statement,
                                         @RequestParam(value = "solution", required = false) MultipartFile solution) {
        return seriesService.create(id, title, difficulty, statement, solution);
    }

    @PutMapping("/series/{id}")
    public ChapterSeriesDto updateSeries(@PathVariable Long id, @Valid @RequestBody SeriesRequest request) {
        return seriesService.update(id, request);
    }

    @PostMapping(value = "/series/{id}/statement", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChapterSeriesDto uploadSeriesStatement(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return seriesService.upload(id, SeriesService.Part.STATEMENT, file);
    }

    @PostMapping(value = "/series/{id}/solution", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ChapterSeriesDto uploadSeriesSolution(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return seriesService.upload(id, SeriesService.Part.SOLUTION, file);
    }

    @DeleteMapping("/series/{id}/solution")
    public ChapterSeriesDto removeSeriesSolution(@PathVariable Long id) {
        return seriesService.removeSolution(id);
    }

    @PostMapping("/series/{id}/submit")
    public ChapterSeriesDto submitSeries(@PathVariable Long id) {
        return seriesService.submit(id);
    }

    @PostMapping("/series/{id}/withdraw")
    public ChapterSeriesDto withdrawSeries(@PathVariable Long id) {
        return seriesService.withdraw(id);
    }

    @PostMapping("/series/{id}/move")
    public List<ChapterSeriesDto> moveSeries(@PathVariable Long id, @RequestParam("direction") int direction) {
        return seriesService.move(id, direction);
    }

    @DeleteMapping("/series/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSeries(@PathVariable Long id) {
        seriesService.delete(id);
    }

    // ---- tips of a chapter

    @PostMapping("/chapters/{id}/tips")
    @ResponseStatus(HttpStatus.CREATED)
    public ChapterTipDto createTip(@PathVariable Long id, @Valid @RequestBody ChapterTipRequest request) {
        return tipService.create(id, request);
    }

    @PutMapping("/tips/{id}")
    public ChapterTipDto updateTip(@PathVariable Long id, @Valid @RequestBody ChapterTipRequest request) {
        return tipService.update(id, request);
    }

    @PostMapping("/tips/{id}/submit")
    public ChapterTipDto submitTip(@PathVariable Long id) {
        return tipService.submit(id);
    }

    @PostMapping("/tips/{id}/withdraw")
    public ChapterTipDto withdrawTip(@PathVariable Long id) {
        return tipService.withdraw(id);
    }

    @PostMapping("/tips/{id}/move")
    public List<ChapterTipDto> moveTip(@PathVariable Long id, @RequestParam("direction") int direction) {
        return tipService.move(id, direction);
    }

    @DeleteMapping("/tips/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTip(@PathVariable Long id) {
        tipService.delete(id);
    }

    @PostMapping(value = "/lessons/{id}/resources", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ResourceDto upload(@PathVariable Long id,
                              @RequestParam("file") MultipartFile file,
                              @RequestParam(value = "title", required = false) @Size(max = 200) String title,
                              @RequestParam(value = "type", required = false) ResourceType type) {
        return resourceService.upload(id, title, type, file);
    }

    @PostMapping("/lessons/{id}/resources/link")
    @ResponseStatus(HttpStatus.CREATED)
    public ResourceDto addLink(@PathVariable Long id, @Valid @RequestBody ResourceLinkRequest request) {
        return resourceService.addLink(id, request);
    }

    // ---- exercises of a chapter
    @PostMapping("/chapters/{id}/exercises")
    @ResponseStatus(HttpStatus.CREATED)
    public ExerciseDto createExercise(@PathVariable Long id, @Valid @RequestBody ExerciseRequest request) {
        return exerciseService.create(id, request);
    }

    @PutMapping("/exercises/{id}")
    public ExerciseDto updateExercise(@PathVariable Long id, @Valid @RequestBody ExerciseRequest request) {
        return exerciseService.update(id, request);
    }

    @PostMapping("/exercises/{id}/submit")
    public ExerciseDto submitExercise(@PathVariable Long id) {
        return exerciseService.submit(id);
    }

    @PostMapping("/exercises/{id}/withdraw")
    public ExerciseDto withdrawExercise(@PathVariable Long id) {
        return exerciseService.withdraw(id);
    }

    @DeleteMapping("/exercises/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteExercise(@PathVariable Long id) {
        exerciseService.delete(id);
    }

    // ---- quizzes
    /** Question-by-question results of an exercise (first attempt of each student). */
    @GetMapping("/exercises/{id}/stats")
    public AssessmentStatsDto exerciseStats(@PathVariable Long id) {
        return statsService.exercise(id);
    }

    /** Question-by-question results of a quiz (first attempt of each student). */
    @GetMapping("/quizzes/{id}/stats")
    public AssessmentStatsDto quizStats(@PathVariable Long id) {
        return statsService.quiz(id);
    }

    @PostMapping("/chapters/{id}/quizzes")
    @ResponseStatus(HttpStatus.CREATED)
    public QuizDto createQuiz(@PathVariable Long id, @Valid @RequestBody QuizRequest request) {
        return quizService.create(id, request);
    }

    @PutMapping("/quizzes/{id}")
    public QuizDto updateQuiz(@PathVariable Long id, @Valid @RequestBody QuizRequest request) {
        return quizService.update(id, request);
    }

    @PostMapping("/quizzes/{id}/submit")
    public QuizDto submitQuiz(@PathVariable Long id) {
        return quizService.submit(id);
    }

    @PostMapping("/quizzes/{id}/withdraw")
    public QuizDto withdrawQuiz(@PathVariable Long id) {
        return quizService.withdraw(id);
    }

    @DeleteMapping("/quizzes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteQuiz(@PathVariable Long id) {
        quizService.delete(id);
    }

    // ---- past national / regional exams and semester contrôles
    @GetMapping("/curricula")
    public List<CurriculumRefDto> myCurricula() {
        return examService.myCurricula();
    }

    @GetMapping("/exams")
    public List<ExamDto> myExams() {
        return examService.myExams();
    }

    @PostMapping("/curricula/{id}/exams")
    @ResponseStatus(HttpStatus.CREATED)
    public ExamDto createExam(@PathVariable Long id, @Valid @RequestBody ExamRequest request) {
        return examService.create(id, request);
    }

    @PutMapping("/exams/{id}")
    public ExamDto updateExam(@PathVariable Long id, @Valid @RequestBody ExamRequest request) {
        return examService.update(id, request);
    }

    @GetMapping("/curricula/{id}/chapters")
    public List<ChapterRefDto> chapters(@PathVariable Long id) {
        return examService.chapters(id);
    }

    @PutMapping("/exams/{id}/exercises")
    public ExamDto saveExamExercises(@PathVariable Long id, @Valid @RequestBody ExamExercisesRequest request) {
        return examService.saveExercises(id, request.exercises());
    }

    // ---- questions asked by students under the teacher's lessons
    @GetMapping("/questions")
    public List<LessonQuestionDto> questions() {
        return discussionService.forTeacher();
    }

    @PostMapping(value = "/exams/{id}/subject", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ExamDto uploadSubject(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return examService.upload(id, ExamService.Part.SUBJECT, file);
    }

    @PostMapping(value = "/exams/{id}/solution", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ExamDto uploadSolution(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return examService.upload(id, ExamService.Part.SOLUTION, file);
    }

    @PostMapping("/exams/{id}/submit")
    public ExamDto submitExam(@PathVariable Long id) {
        return examService.submit(id);
    }

    @PostMapping("/exams/{id}/withdraw")
    public ExamDto withdrawExam(@PathVariable Long id) {
        return examService.withdraw(id);
    }

    @DeleteMapping("/exams/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteExam(@PathVariable Long id) {
        examService.delete(id);
    }

    // ---- results and manual correction
    @GetMapping("/corrections")
    public PageResponse<CorrectionQueueItemDto> corrections(
            @PageableDefault(size = 20, sort = "submittedAt", direction = Sort.Direction.ASC) Pageable pageable) {
        return exerciseService.correctionQueue(pageable);
    }

    @GetMapping("/exercise-attempts/{id}")
    public AttemptResultDto exerciseAttempt(@PathVariable Long id) {
        return exerciseService.attempt(id);
    }

    @PutMapping("/exercise-attempts/{id}/questions/{questionId}/correction")
    public AttemptResultDto correct(@PathVariable Long id, @PathVariable Long questionId,
                                    @Valid @RequestBody CorrectionRequest request) {
        return exerciseService.correct(id, questionId, request.points(), request.comment());
    }

    @GetMapping("/quiz-attempts/{id}")
    public AttemptResultDto quizAttempt(@PathVariable Long id) {
        return quizService.attempt(id);
    }

    @DeleteMapping("/resources/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteResource(@PathVariable Long id) {
        resourceService.delete(id);
    }
}
