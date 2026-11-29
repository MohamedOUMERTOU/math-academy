package com.mathacademy.service;

import com.mathacademy.dto.AccessUrlDto;
import com.mathacademy.dto.ChapterSeriesDto;
import com.mathacademy.dto.SeriesRequest;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.ChapterSeries;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ExerciseDifficulty;
import com.mathacademy.enums.ResourceType;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.ContentMapper;
import com.mathacademy.repository.ChapterSeriesRepository;
import com.mathacademy.repository.UserProfileRepository;
import com.mathacademy.service.storage.SignedUrlService;
import com.mathacademy.service.storage.StorageService;
import com.mathacademy.service.storage.StoredObject;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/**
 * Exercise series of a chapter: a statement PDF, and a solution as a PDF and/or a video link. Written by the
 * programme's teacher and published after review (any change sends a published series back to draft).
 */
@Service
@RequiredArgsConstructor
public class SeriesService {

    public enum Part { STATEMENT, SOLUTION, VIDEO }

    private final ChapterSeriesRepository seriesRepository;
    private final UserProfileRepository userProfileRepository;
    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final StorageService storageService;
    private final StorageCleanup storageCleanup;
    private final SignedUrlService signedUrlService;
    private final PublicationWorkflow workflow;
    private final AuditService auditService;

    // ------------------------------------------------------------------ teacher

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<ChapterSeriesDto> forChapter(Long chapterId) {
        Chapter chapter = curriculumService.findChapter(chapterId);
        accessPolicy.assertCanEditChapter(chapter, currentUserService.require());
        return seriesRepository.findByChapterIdOrderByPositionAscIdAsc(chapterId).stream().map(ContentMapper::toDto).toList();
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterSeriesDto create(Long chapterId, String title, ExerciseDifficulty difficulty,
                                   MultipartFile statement, MultipartFile solution) {
        UserProfile me = currentUserService.require();
        Chapter chapter = curriculumService.findChapter(chapterId);
        accessPolicy.assertCanEditChapter(chapter, me);
        if (!StringUtils.hasText(title) || title.trim().length() > 200) {
            throw BusinessException.badRequest("Donnez un titre à la série (200 caractères au plus)");
        }
        ChapterSeries series = new ChapterSeries();
        series.setChapter(chapter);
        series.setTitle(title.trim());
        series.setDifficulty(difficulty == null ? ExerciseDifficulty.MEDIUM : difficulty);
        series.setPosition(seriesRepository.maxPosition(chapterId) + 1);
        series.setAuthor(userProfileRepository.getReferenceById(me.getId()));
        seriesRepository.saveAndFlush(series);
        storeFile(series, Part.STATEMENT, statement);
        if (solution != null && !solution.isEmpty()) {
            storeFile(series, Part.SOLUTION, solution);
        }
        return ContentMapper.toDto(series);
    }

    /** Updates title, difficulty and solution video. A published series goes back to DRAFT. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterSeriesDto update(Long id, SeriesRequest request) {
        ChapterSeries series = findEditable(id);
        series.setTitle(request.title().trim());
        series.setDifficulty(request.difficulty());
        series.setSolutionVideoUrl(StringUtils.hasText(request.solutionVideoUrl()) ? request.solutionVideoUrl().trim() : null);
        series.setStatus(ContentStatus.DRAFT);
        seriesRepository.saveAndFlush(series);
        return ContentMapper.toDto(series);
    }

    /** Adds or replaces the statement or the solution PDF. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterSeriesDto upload(Long id, Part part, MultipartFile file) {
        if (part == Part.VIDEO) {
            throw BusinessException.badRequest("La vidéo du corrigé est un lien, pas un fichier");
        }
        ChapterSeries series = findEditable(id);
        storeFile(series, part, file);
        series.setStatus(ContentStatus.DRAFT);
        seriesRepository.saveAndFlush(series);
        return ContentMapper.toDto(series);
    }

    /** Removes the solution PDF (the statement is required). */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterSeriesDto removeSolution(Long id) {
        ChapterSeries series = findEditable(id);
        String previous = series.getSolutionKey();
        series.setSolutionKey(null);
        series.setSolutionFilename(null);
        series.setSolutionSizeBytes(null);
        series.setStatus(ContentStatus.DRAFT);
        seriesRepository.saveAndFlush(series);
        storageCleanup.deleteAfterCommit(previous == null ? List.of() : List.of(previous));
        return ContentMapper.toDto(series);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterSeriesDto submit(Long id) {
        ChapterSeries series = findEditable(id);
        if (series.getStatementKey() == null) {
            throw BusinessException.badRequest("Ajoutez l'énoncé (PDF) avant de soumettre la série");
        }
        workflow.submit(series, currentUserService.require());
        return ContentMapper.toDto(series);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterSeriesDto withdraw(Long id) {
        ChapterSeries series = findEditable(id);
        workflow.withdraw(series);
        return ContentMapper.toDto(series);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public void delete(Long id) {
        ChapterSeries series = findEditable(id);
        series.markDeleted();
        renumber(series.getChapter().getId(), id);
        auditService.record("SERIES_DELETED", "ChapterSeries", id, Map.of("title", series.getTitle()));
    }

    /** Moves the series one place up ({@code direction < 0}) or down ({@code direction > 0}). Order changes need no review. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public List<ChapterSeriesDto> move(Long id, int direction) {
        ChapterSeries series = findOwned(id);
        List<ChapterSeries> list = new java.util.ArrayList<>(
                seriesRepository.findByChapterIdOrderByPositionAscIdAsc(series.getChapter().getId()));
        int from = list.indexOf(series);
        int to = from + Integer.signum(direction);
        if (from >= 0 && to >= 0 && to < list.size()) {
            list.remove(from);
            list.add(to, series);
            for (int i = 0; i < list.size(); i++) {
                list.get(i).setPosition(i + 1);
            }
            seriesRepository.flush();
        }
        return list.stream().map(ContentMapper::toDto).toList();
    }

    // ------------------------------------------------------------------ admin review

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ChapterSeriesDto get(Long id) {
        return ContentMapper.toDto(find(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ChapterSeriesDto approve(Long id) {
        ChapterSeries series = find(id);
        workflow.approve(series, currentUserService.require());
        return ContentMapper.toDto(series);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ChapterSeriesDto reject(Long id, String comment) {
        ChapterSeries series = find(id);
        workflow.reject(series, currentUserService.require(), comment);
        return ContentMapper.toDto(series);
    }

    // ------------------------------------------------------------------ students

    /** Published series of a chapter the caller may study. */
    @Transactional(readOnly = true)
    public List<ChapterSeriesDto> published(Chapter chapter) {
        return seriesRepository.findByChapterIdAndStatusOrderByPositionAscIdAsc(chapter.getId(), ContentStatus.PUBLISHED)
                .stream().map(ContentMapper::toDto).toList();
    }

    /** Short-lived URL to the statement, the solution or the video. The teacher and admins see every status. */
    @Transactional(readOnly = true)
    public AccessUrlDto accessUrl(Long id, Part part) {
        UserProfile me = currentUserService.require();
        ChapterSeries series = find(id);
        if (!accessPolicy.canEditCurriculum(series.getChapter().getCurriculum(), me)) {
            if (series.getStatus() != ContentStatus.PUBLISHED) {
                throw new NotFoundException("Series", id);
            }
            accessPolicy.assertCanStudyChapter(series.getChapter(), me);
        }
        if (part == Part.VIDEO) {
            if (series.getSolutionVideoUrl() == null) {
                throw new NotFoundException("Series solution", id);
            }
            return new AccessUrlDto(series.getSolutionVideoUrl(), null, null, ResourceType.VIDEO);
        }
        String key = part == Part.STATEMENT ? series.getStatementKey() : series.getSolutionKey();
        String name = part == Part.STATEMENT ? series.getStatementFilename() : series.getSolutionFilename();
        if (key == null) {
            throw new NotFoundException(part == Part.STATEMENT ? "Series statement" : "Series solution", id);
        }
        SignedUrlService.SignedUrl signed = storageService.presignedUrl(key, name)
                .orElseGet(() -> signedUrlService.sign(key, name));
        return new AccessUrlDto(signed.url(), signed.expiresAt(), "application/pdf", ResourceType.PDF);
    }

    // ------------------------------------------------------------------ helpers

    private void storeFile(ChapterSeries series, Part part, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw BusinessException.badRequest("Choisissez un fichier PDF");
        }
        if (FileValidation.detectType(file) != ResourceType.PDF) {
            throw BusinessException.badRequest("Les séries d'exercices sont des fichiers PDF");
        }
        FileValidation.validate(file, ResourceType.PDF);
        StoredObject stored = storageService.store("chapters/" + series.getChapter().getId() + "/series", file);
        String previous;
        if (part == Part.STATEMENT) {
            previous = series.getStatementKey();
            series.setStatementKey(stored.key());
            series.setStatementFilename(stored.originalFilename());
            series.setStatementSizeBytes(stored.sizeBytes());
        } else {
            previous = series.getSolutionKey();
            series.setSolutionKey(stored.key());
            series.setSolutionFilename(stored.originalFilename());
            series.setSolutionSizeBytes(stored.sizeBytes());
        }
        try {
            seriesRepository.saveAndFlush(series);
        } catch (RuntimeException e) {
            storageService.delete(stored.key());
            throw e;
        }
        storageCleanup.deleteAfterCommit(previous == null ? List.of() : List.of(previous));
    }

    private void renumber(Long chapterId, Long removedId) {
        int position = 1;
        for (ChapterSeries s : seriesRepository.findByChapterIdOrderByPositionAscIdAsc(chapterId)) {
            if (!s.getId().equals(removedId)) {
                s.setPosition(position++);
            }
        }
    }

    private ChapterSeries find(Long id) {
        ChapterSeries series = seriesRepository.findById(id).orElseThrow(() -> new NotFoundException("Series", id));
        if (series.getChapter().isDeleted() || series.getChapter().getCurriculum().isDeleted()) {
            throw new NotFoundException("Series", id);
        }
        return series;
    }

    private ChapterSeries findOwned(Long id) {
        ChapterSeries series = find(id);
        accessPolicy.assertCanEditChapter(series.getChapter(), currentUserService.require());
        return series;
    }

    private ChapterSeries findEditable(Long id) {
        ChapterSeries series = findOwned(id);
        if (series.getStatus() == ContentStatus.PENDING) {
            throw BusinessException.conflict("Cette série est en cours de validation. Retirez-la pour la modifier.");
        }
        return series;
    }
}
