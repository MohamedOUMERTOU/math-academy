package com.mathacademy.service;

import com.mathacademy.dto.AttemptSummaryDto;
import com.mathacademy.dto.ChapterNodeDto;
import com.mathacademy.dto.ChapterViewDto;
import com.mathacademy.dto.CourseNodeDto;
import com.mathacademy.dto.CurriculumOutlineDto;
import com.mathacademy.dto.LearningCurriculumDto;
import com.mathacademy.dto.LessonViewDto;
import com.mathacademy.dto.ProgressDto;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.EnrollmentStatus;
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
    private final SeriesService seriesService;
    private final TipService tipService;

    @Transactional(readOnly = true)
    public LearningCurriculumDto curriculum(Long id) {
        UserProfile me = currentUserService.require();
        Curriculum c = currentUserService.isAdmin() ? curriculumService.findCurriculum(id) : curriculumService.findPublished(id);
        accessPolicy.assertCanStudyCurriculum(c, me);
        ProgressService.CurriculumProgress progress = progressService.compute(me.getId(), id);
        EnrollmentStatus status = accessPolicy.accessStatus(c, me).orElse(null);
        CurriculumOutlineDto outline = curriculumService.outline(c, CurriculumService.OutlineView.PUBLIC, progress.states());
        List<Long> chapterIds = outline.semesters().stream().flatMap(s -> s.modules().stream())
                .flatMap(m -> m.chapters().stream()).map(ChapterNodeDto::id).toList();
        return new LearningCurriculumDto(outline,
                status, progress.completedLessons(), progress.totalLessons(), progress.percent(),
                progress.nextLesson() == null ? null : progress.nextLesson().getId(),
                List.copyOf(progressService.chapterResults(me.getId(), chapterIds).values()),
                curriculumService.teacherOf(c.getId()).orElse(null));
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
        return new LessonViewDto(ContentMapper.context(lesson), lesson.getEstimatedMinutes(), content.getVersion(),
                content.getBodyMarkdown(), content.getPublishedAt(),
                ContentMapper.courseResources(content),
                content.summary().map(ContentMapper::toResourceDto).orElse(null),
                content.mindMap().map(ContentMapper::toResourceDto).orElse(null),
                previous == null ? null : previous.getId(), previous == null ? null : previous.getTitle(),
                next == null ? null : next.getId(), next == null ? null : next.getTitle(),
                check.read(), student && check.mastered(), check.assessments(), check.passed());
    }

    /**
     * A chapter for students: its courses and lessons (with the caller's progress), and its published quizzes,
     * exercises, series, tips and the exam papers that cover it.
     */
    @Transactional(readOnly = true)
    public ChapterViewDto chapter(Long id) {
        UserProfile me = currentUserService.require();
        Chapter chapter = curriculumService.findChapter(id);
        accessPolicy.assertCanStudyChapter(chapter, me);
        Curriculum c = chapter.getCurriculum();
        ProgressService.CurriculumProgress progress = progressService.compute(me.getId(), c.getId());
        List<CourseNodeDto> courses = curriculumService.outline(c, CurriculumService.OutlineView.PUBLIC, progress.states())
                .semesters().stream().flatMap(s -> s.modules().stream()).flatMap(m -> m.chapters().stream())
                .filter(ch -> ch.id().equals(id)).findFirst().map(ChapterNodeDto::courses).orElse(List.of());
        return new ChapterViewDto(ContentMapper.context(chapter), chapter.getDescription(), courses,
                quizService.summaries(id, me), exerciseService.summaries(id, me),
                seriesService.published(chapter), tipService.published(chapter),
                examService.chapterExams(c.getId(), id));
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
