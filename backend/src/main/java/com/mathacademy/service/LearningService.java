package com.mathacademy.service;

import com.mathacademy.dto.AttemptSummaryDto;
import com.mathacademy.dto.ExamSummaryDto;
import com.mathacademy.dto.ExerciseSummaryDto;
import com.mathacademy.dto.LessonTipDto;
import com.mathacademy.dto.LearningCurriculumDto;
import com.mathacademy.dto.LessonViewDto;
import com.mathacademy.dto.ProgressDto;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.LessonSeries;
import com.mathacademy.entity.LessonTip;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.enums.TipTarget;
import com.mathacademy.enums.UserRole;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.ContentMapper;
import com.mathacademy.repository.LessonRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Studying: curriculum outline with progress, published lesson content, completion. Students see PUBLISHED content only. */
@Service
@RequiredArgsConstructor
public class LearningService {

    private final CurriculumService curriculumService;
    private final LessonContentService contentService;
    private final LessonRepository lessonRepository;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final ProgressService progressService;
    private final ExerciseService exerciseService;
    private final QuizService quizService;
    private final ExamService examService;

    @Transactional(readOnly = true)
    public LearningCurriculumDto curriculum(Long id) {
        UserProfile me = currentUserService.require();
        Curriculum c = currentUserService.isAdmin() ? curriculumService.findCurriculum(id) : curriculumService.findPublished(id);
        accessPolicy.assertCanStudyCurriculum(c, me);
        ProgressService.CurriculumProgress progress = progressService.compute(me.getId(), id);
        EnrollmentStatus status = accessPolicy.accessStatus(c, me).orElse(null);
        return new LearningCurriculumDto(
                curriculumService.outline(c, CurriculumService.OutlineView.PUBLIC, progress.states()),
                status, progress.completedLessons(), progress.totalLessons(), progress.percent(),
                progress.nextLesson() == null ? null : progress.nextLesson().getId());
    }

    /** Published content of a lesson with previous / next lessons in reading order. Records the visit for students. */
    @Transactional
    public LessonViewDto lesson(Long id) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(id);
        accessPolicy.assertCanStudyLesson(lesson, me);
        LessonContent content = contentService.publishedVersion(id)
                .orElseThrow(() -> new NotFoundException("Published content of lesson", id));

        List<Lesson> order = lessonRepository.findAvailableInCurriculum(lesson.getCurriculum().getId());
        int index = indexOf(order, id);
        Lesson previous = index > 0 ? order.get(index - 1) : null;
        Lesson next = index >= 0 && index < order.size() - 1 ? order.get(index + 1) : null;

        boolean student = currentUserService.primaryRole() == UserRole.STUDENT;
        if (student) {
            progressService.touch(me, lesson);
        }
        ProgressService.LessonCheck check = student ? progressService.check(me.getId(), lesson)
                : new ProgressService.LessonCheck(false, false, 0, 0);
        List<ExerciseSummaryDto> exercises = exerciseService.summaries(id, me);
        List<ExamSummaryDto> exams = examService.chapterExams(lesson.getCurriculum().getId(), lesson.getChapter().getId());
        return new LessonViewDto(ContentMapper.context(lesson), lesson.getEstimatedMinutes(), content.getVersion(),
                content.getBodyMarkdown(), content.getPublishedAt(),
                ContentMapper.courseResources(content),
                exercises, quizService.summaries(id, me),
                previous == null ? null : previous.getId(), previous == null ? null : previous.getTitle(),
                next == null ? null : next.getId(), next == null ? null : next.getTitle(),
                check.read(), student && check.mastered(), check.assessments(), check.passed(),
                content.getSeries().stream().map(ContentMapper::toSeriesDto).toList(),
                visibleTips(content, exercises, exams), exams);
    }

    /**
     * Tips students may see: one on an online exercise that is not published is left out; one whose series or
     * exam paper is no longer listed on the lesson is shown as a tip on the course.
     */
    private static List<LessonTipDto> visibleTips(LessonContent content, List<ExerciseSummaryDto> exercises,
                                                  List<ExamSummaryDto> exams) {
        Set<Long> online = exercises.stream().map(ExerciseSummaryDto::id).collect(Collectors.toSet());
        Set<Long> series = content.getSeries().stream().map(LessonSeries::getId).collect(Collectors.toSet());
        Set<Long> papers = exams.stream().map(ExamSummaryDto::id).collect(Collectors.toSet());
        List<LessonTipDto> out = new ArrayList<>();
        for (LessonTip t : content.getTips()) {
            switch (t.getTargetType()) {
                case COURSE -> out.add(ContentMapper.toTipDto(t));
                case EXERCISE -> {
                    if (online.contains(t.getTargetId())) {
                        out.add(ContentMapper.toTipDto(t));
                    }
                }
                case SERIES -> out.add(series.contains(t.getTargetId()) ? ContentMapper.toTipDto(t) : onCourse(t));
                case EXAM -> out.add(papers.contains(t.getTargetId()) ? ContentMapper.toTipDto(t) : onCourse(t));
            }
        }
        return out;
    }

    private static LessonTipDto onCourse(LessonTip t) {
        return new LessonTipDto(t.getId(), TipTarget.COURSE, null, t.getBody());
    }

    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public ProgressDto complete(Long lessonId) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanStudyLesson(lesson, me);
        if (contentService.publishedVersion(lessonId).isEmpty()) {
            throw BusinessException.badRequest("Cette leçon n'a pas encore de contenu publié");
        }
        return progressService.complete(me, lesson);
    }

    /** The caller's exercise and quiz results, most recent first. */
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional(readOnly = true)
    public List<AttemptSummaryDto> myResults() {
        UserProfile me = currentUserService.require();
        List<AttemptSummaryDto> results = new ArrayList<>(exerciseService.recentAttempts(me));
        results.addAll(quizService.recentAttempts(me));
        results.sort(Comparator.comparing(AttemptSummaryDto::submittedAt, Comparator.nullsLast(Comparator.reverseOrder())));
        return results;
    }

    private static int indexOf(List<Lesson> lessons, Long id) {
        for (int i = 0; i < lessons.size(); i++) {
            if (lessons.get(i).getId().equals(id)) {
                return i;
            }
        }
        return -1;
    }
}
