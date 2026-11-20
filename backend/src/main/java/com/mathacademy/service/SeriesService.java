package com.mathacademy.service;

import com.mathacademy.dto.LessonWorkspaceDto;
import com.mathacademy.dto.SeriesRequest;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.LessonSeries;
import com.mathacademy.entity.Resource;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ExerciseDifficulty;
import com.mathacademy.enums.TipTarget;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.repository.LessonContentRepository;
import com.mathacademy.repository.LessonSeriesRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Exercise series of a lesson: a statement PDF and an optional solution PDF. Like the other files, a series
 * belongs to a content version: changes go into the working version and are validated with the lesson.
 */
@Service
@RequiredArgsConstructor
public class SeriesService {

    public enum Part { STATEMENT, SOLUTION }

    private static final String SOLUTION_SUFFIX = " (corrigé)";

    private final LessonSeriesRepository seriesRepository;
    private final LessonContentRepository contentRepository;
    private final LessonContentService contentService;
    private final ResourceService resourceService;
    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto create(Long lessonId, String title, ExerciseDifficulty difficulty,
                                     MultipartFile statement, MultipartFile solution) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);
        if (!StringUtils.hasText(title) || title.trim().length() > 200) {
            throw BusinessException.badRequest("Donnez un titre à la série (200 caractères au plus)");
        }
        LessonContent working = contentService.editableWorkingVersion(lesson, me);
        LessonSeries series = new LessonSeries();
        series.setLessonContent(working);
        series.setPosition(working.getSeries().size() + 1);
        series.setTitle(title.trim());
        series.setDifficulty(difficulty == null ? ExerciseDifficulty.MEDIUM : difficulty);
        series.setStatement(resourceService.storePdf(working, series.getTitle(), statement));
        if (solution != null && !solution.isEmpty()) {
            series.setSolution(resourceService.storePdf(working, series.getTitle() + SOLUTION_SUFFIX, solution));
        }
        working.getSeries().add(series);
        contentRepository.saveAndFlush(working);
        return contentService.workspaceOf(lesson);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto update(Long seriesId, SeriesRequest request) {
        Editing e = editing(seriesId);
        e.series().setTitle(request.title().trim());
        e.series().setDifficulty(request.difficulty());
        contentRepository.saveAndFlush(e.working());
        return contentService.workspaceOf(e.lesson());
    }

    /** Adds or replaces the statement or the solution PDF. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto upload(Long seriesId, Part part, MultipartFile file) {
        Editing e = editing(seriesId);
        LessonSeries series = e.series();
        String title = part == Part.STATEMENT ? series.getTitle() : series.getTitle() + SOLUTION_SUFFIX;
        Resource stored = resourceService.storePdf(e.working(), title, file);
        Resource previous = part == Part.STATEMENT ? series.getStatement() : series.getSolution();
        if (part == Part.STATEMENT) {
            series.setStatement(stored);
        } else {
            series.setSolution(stored);
        }
        contentRepository.saveAndFlush(e.working());
        if (previous != null) {
            resourceService.removeFromVersion(e.working(), previous);
        }
        return contentService.workspaceOf(e.lesson());
    }

    /** Removes the solution PDF (the statement is required). */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto removeSolution(Long seriesId) {
        Editing e = editing(seriesId);
        Resource previous = e.series().getSolution();
        if (previous != null) {
            e.series().setSolution(null);
            contentRepository.saveAndFlush(e.working());
            resourceService.removeFromVersion(e.working(), previous);
        }
        return contentService.workspaceOf(e.lesson());
    }

    /** Deletes the series, its files and the tips about it. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto delete(Long seriesId) {
        Editing e = editing(seriesId);
        LessonSeries series = e.series();
        Resource statement = series.getStatement();
        Resource solution = series.getSolution();
        Long id = series.getId();
        e.working().getTips().removeIf(t -> t.getTargetType() == TipTarget.SERIES && id.equals(t.getTargetId()));
        e.working().getSeries().remove(series);
        renumber(e.working());
        contentRepository.saveAndFlush(e.working());
        if (statement != null) {
            resourceService.removeFromVersion(e.working(), statement);
        }
        if (solution != null) {
            resourceService.removeFromVersion(e.working(), solution);
        }
        return contentService.workspaceOf(e.lesson());
    }

    /** Moves the series one place up ({@code direction < 0}) or down ({@code direction > 0}). */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto move(Long seriesId, int direction) {
        Editing e = editing(seriesId);
        List<LessonSeries> list = e.working().getSeries();
        int from = list.indexOf(e.series());
        int to = from + Integer.signum(direction);
        if (to >= 0 && to < list.size()) {
            list.remove(from);
            list.add(to, e.series());
            renumber(e.working());
            contentRepository.saveAndFlush(e.working());
        }
        return contentService.workspaceOf(e.lesson());
    }

    // ------------------------------------------------------------------ helpers

    private record Editing(Lesson lesson, LessonContent working, LessonSeries series) {
    }

    /** The series to change, in the working version (started from the published one if needed). */
    private Editing editing(Long seriesId) {
        UserProfile me = currentUserService.require();
        LessonSeries found = seriesRepository.findById(seriesId).orElseThrow(() -> new NotFoundException("Series", seriesId));
        Lesson lesson = found.getLessonContent().getLesson();
        if (lesson.isDeleted()) {
            throw new NotFoundException("Series", seriesId);
        }
        accessPolicy.assertCanEditLesson(lesson, me);
        LessonContent working = contentService.editableWorkingVersion(lesson, me);
        return new Editing(lesson, working, contentService.resolveSeries(working, seriesId));
    }

    private static void renumber(LessonContent content) {
        int position = 1;
        for (LessonSeries s : content.getSeries()) {
            s.setPosition(position++);
        }
    }
}
