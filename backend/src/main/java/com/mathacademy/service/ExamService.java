package com.mathacademy.service;

import com.mathacademy.dto.AccessUrlDto;
import com.mathacademy.dto.ChapterRefDto;
import com.mathacademy.dto.CurriculumRefDto;
import com.mathacademy.dto.ExamDto;
import com.mathacademy.dto.ExamExerciseDto;
import com.mathacademy.dto.ExamExerciseInput;
import com.mathacademy.dto.ExamPracticeDto;
import com.mathacademy.dto.ExamRevisionItemDto;
import com.mathacademy.dto.ExamSessionDto;
import com.mathacademy.dto.ExamRequest;
import com.mathacademy.dto.ExamSummaryDto;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.Exam;
import com.mathacademy.entity.Semester;
import com.mathacademy.entity.ExamExercise;
import com.mathacademy.entity.ExamSession;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ExamKind;
import com.mathacademy.enums.ResourceType;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.ForbiddenException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.repository.CurriculumRepository;
import com.mathacademy.repository.ChapterRepository;
import com.mathacademy.repository.SemesterRepository;
import com.mathacademy.repository.ExamRepository;
import com.mathacademy.repository.ExamSessionRepository;
import com.mathacademy.repository.TeacherAssignmentRepository;
import com.mathacademy.repository.UserProfileRepository;
import com.mathacademy.service.storage.SignedUrlService;
import com.mathacademy.service.storage.StorageService;
import com.mathacademy.service.storage.StoredObject;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.HashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Past national / regional exams of a curriculum (sujet PDF + corrigé PDF and/or video). Any teacher assigned to a
 * lesson of the curriculum may add them; they go through the publication workflow. The published list is public,
 * the files are for enrolled students (ACTIVE / COMPLETED), the curriculum's teachers and administrators.
 */
@Service
@RequiredArgsConstructor
public class ExamService {

    public enum Part { SUBJECT, SOLUTION, VIDEO }

    private final ExamRepository examRepository;
    private final ExamSessionRepository sessionRepository;
    private final ChapterRepository chapterRepository;
    private final SemesterRepository semesterRepository;
    private final CurriculumRepository curriculumRepository;
    private final TeacherAssignmentRepository assignmentRepository;
    private final UserProfileRepository userProfileRepository;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final StorageService storageService;
    private final StorageCleanup storageCleanup;
    private final SignedUrlService signedUrlService;
    private final PublicationWorkflow workflow;
    private final AuditService auditService;

    // ------------------------------------------------------------------ public

    /** Published national / regional exams of a curriculum (contrôles are listed with their semester). */
    @Transactional(readOnly = true)
    public List<ExamSummaryDto> published(Long curriculumId) {
        return examRepository.findByCurriculumIdAndStatusOrderByYearDescSessionAsc(curriculumId, ContentStatus.PUBLISHED)
                .stream().filter(e -> e.getKind() != ExamKind.CONTROL).map(ExamService::toSummary).toList();
    }

    /** Published contrôles of a semester, newest first. Students need an ACTIVE / COMPLETED enrollment. */
    @Transactional(readOnly = true)
    public List<ExamSummaryDto> semesterControls(Long semesterId) {
        UserProfile me = currentUserService.require();
        Semester semester = semesterRepository.findById(semesterId)
                .filter(x -> !x.getCurriculum().isDeleted())
                .orElseThrow(() -> new NotFoundException("Semester", semesterId));
        accessPolicy.assertCanStudyCurriculum(semester.getCurriculum(), me);
        return examRepository.findBySemesterIdAndStatusOrderByYearDescControlNumberAsc(semesterId, ContentStatus.PUBLISHED)
                .stream().map(ExamService::toSummary).toList();
    }

    // ------------------------------------------------------------------ teacher

    /** Curricula in which the caller may add exams (all for administrators). */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<CurriculumRefDto> myCurricula() {
        UserProfile me = currentUserService.require();
        List<Curriculum> list = currentUserService.isAdmin()
                ? curriculumRepository.findAll()
                : assignmentRepository.findCurriculaOfTeacher(me.getId());
        return list.stream().map(c -> new CurriculumRefDto(c.getId(), c.getTitle(), c.getLevel(), c.getStream())).toList();
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<ExamDto> myExams() {
        if (currentUserService.isAdmin()) {
            return examRepository.findAllByOrderByYearDescSessionAsc().stream().map(ExamService::toDto).toList();
        }
        List<Long> ids = myCurricula().stream().map(CurriculumRefDto::id).toList();
        return ids.isEmpty() ? List.of()
                : examRepository.findByCurriculumIdInOrderByYearDescSessionAsc(ids).stream().map(ExamService::toDto).toList();
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto create(Long curriculumId, ExamRequest request) {
        UserProfile me = currentUserService.require();
        Curriculum curriculum = curriculumRepository.findById(curriculumId)
                .orElseThrow(() -> new NotFoundException("Curriculum", curriculumId));
        assertCanEdit(curriculum, me);
        Exam exam = new Exam();
        exam.setCurriculum(curriculum);
        exam.setAuthor(userProfileRepository.getReferenceById(me.getId()));
        apply(exam, request);
        examRepository.saveAndFlush(exam);
        return toDto(exam);
    }

    /** Updates the metadata. A published exam goes back to DRAFT and must be submitted again. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto update(Long id, ExamRequest request) {
        Exam exam = findEditable(id);
        apply(exam, request);
        exam.setStatus(ContentStatus.DRAFT);
        examRepository.saveAndFlush(exam);
        return toDto(exam);
    }

    /** Uploads (or replaces) the paper or its solution. PDF only ({@code part} SUBJECT or SOLUTION). */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto upload(Long id, Part part, MultipartFile file) {
        Exam exam = findEditable(id);
        FileValidation.validate(file, ResourceType.PDF);
        StoredObject stored = storageService.store("exams/" + exam.getCurriculum().getId(), file);
        String previous;
        if (part == Part.SUBJECT) {
            previous = exam.getSubjectKey();
            exam.setSubjectKey(stored.key());
            exam.setSubjectFilename(stored.originalFilename());
            exam.setSubjectSizeBytes(stored.sizeBytes());
        } else {
            previous = exam.getSolutionKey();
            exam.setSolutionKey(stored.key());
            exam.setSolutionFilename(stored.originalFilename());
            exam.setSolutionSizeBytes(stored.sizeBytes());
        }
        exam.setStatus(ContentStatus.DRAFT);
        try {
            examRepository.saveAndFlush(exam);
        } catch (RuntimeException e) {
            storageService.delete(stored.key());
            throw e;
        }
        storageCleanup.deleteAfterCommit(previous == null ? List.of() : List.of(previous));
        return toDto(exam);
    }

    /** Chapters the exercises of an exam can be tagged with. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<ChapterRefDto> chapters(Long curriculumId) {
        Curriculum curriculum = curriculumRepository.findById(curriculumId)
                .orElseThrow(() -> new NotFoundException("Curriculum", curriculumId));
        assertCanEdit(curriculum, currentUserService.require());
        return chapterRepository.findByCurriculum(curriculumId).stream()
                .map(c -> new ChapterRefDto(c.getId(), c.getTitle(), c.getSemester().getNumber())).toList();
    }

    /** Replaces the exercises of the paper. Like any other change, a published exam goes back to DRAFT. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto saveExercises(Long id, List<ExamExerciseInput> inputs) {
        Exam exam = findEditable(id);
        Map<Long, Chapter> chapters = chapterRepository.findByCurriculum(exam.getCurriculum().getId()).stream()
                .collect(Collectors.toMap(Chapter::getId, Function.identity()));
        exam.getExercises().clear();
        examRepository.flush();
        int position = 1;
        for (ExamExerciseInput in : inputs) {
            ExamExercise x = new ExamExercise();
            x.setExam(exam);
            x.setPosition(position++);
            x.setTitle(in.title().trim());
            if (in.chapterId() != null) {
                Chapter chapter = chapters.get(in.chapterId());
                if (chapter == null) {
                    throw BusinessException.badRequest("Le chapitre choisi n'appartient pas à ce programme");
                }
                x.setChapter(chapter);
            }
            x.setPoints(in.points());
            x.setStatement(StringUtils.hasText(in.statement()) ? in.statement().trim() : null);
            x.setSolution(StringUtils.hasText(in.solution()) ? in.solution().trim() : null);
            exam.getExercises().add(x);
        }
        exam.setStatus(ContentStatus.DRAFT);
        examRepository.saveAndFlush(exam);
        return toDto(exam);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto submit(Long id) {
        Exam exam = findEditable(id);
        if (exam.getSubjectKey() == null) {
            throw BusinessException.badRequest("Ajoutez le sujet (PDF) avant de soumettre l'examen");
        }
        workflow.submit(exam, currentUserService.require());
        return toDto(exam);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto withdraw(Long id) {
        Exam exam = findEditable(id);
        workflow.withdraw(exam);
        return toDto(exam);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public void delete(Long id) {
        Exam exam = findEditable(id);
        exam.markDeleted();
        auditService.record("EXAM_DELETED", "Exam", id, Map.of("title", exam.getTitle()));
    }

    // ------------------------------------------------------------------ admin review

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ExamDto get(Long id) {
        return toDto(find(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ExamDto approve(Long id) {
        Exam exam = find(id);
        workflow.approve(exam, currentUserService.require());
        return toDto(exam);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ExamDto reject(Long id, String comment) {
        Exam exam = find(id);
        workflow.reject(exam, currentUserService.require(), comment);
        return toDto(exam);
    }

    @Transactional(readOnly = true)
    public List<Exam> pending() {
        return examRepository.findByStatus(ContentStatus.PENDING, Pageable.unpaged()).getContent();
    }

    // ------------------------------------------------------------------ files

    /** Short-lived URL to the paper or its solution. Students need an ACTIVE / COMPLETED enrollment. */
    @Transactional(readOnly = true)
    public AccessUrlDto accessUrl(Long id, Part part) {
        UserProfile me = currentUserService.require();
        Exam exam = findReadable(id, me);
        if (part != Part.SUBJECT && hasOpenSession(exam, me)) {
            throw BusinessException.conflict("Terminez votre examen blanc pour voir le corrigé");
        }
        if (part == Part.VIDEO) {
            if (exam.getSolutionVideoUrl() == null) {
                throw new NotFoundException("Exam solution", id);
            }
            return new AccessUrlDto(exam.getSolutionVideoUrl(), null, null, ResourceType.VIDEO);
        }
        String key = part == Part.SUBJECT ? exam.getSubjectKey() : exam.getSolutionKey();
        String name = part == Part.SUBJECT ? exam.getSubjectFilename() : exam.getSolutionFilename();
        if (key == null) {
            throw new NotFoundException(part == Part.SUBJECT ? "Exam subject" : "Exam solution", id);
        }
        SignedUrlService.SignedUrl signed = storageService.presignedUrl(key, name)
                .orElseGet(() -> signedUrlService.sign(key, name));
        return new AccessUrlDto(signed.url(), signed.expiresAt(), "application/pdf", ResourceType.PDF);
    }

    // ------------------------------------------------------------------ practice (students)

    /** The exam with its exercises and the caller's mock exams. */
    @Transactional(readOnly = true)
    public ExamPracticeDto practice(Long id) {
        UserProfile me = currentUserService.require();
        Exam exam = findReadable(id, me);
        return toPractice(exam, me);
    }

    /** Published exam exercises of a curriculum, newest paper first, for revision chapter by chapter. */
    @Transactional(readOnly = true)
    public List<ExamRevisionItemDto> revision(Long curriculumId) {
        UserProfile me = currentUserService.require();
        Curriculum curriculum = curriculumRepository.findById(curriculumId)
                .orElseThrow(() -> new NotFoundException("Curriculum", curriculumId));
        accessPolicy.assertCanStudyCurriculum(curriculum, me);
        return revisionItems(curriculumId, null, me);
    }

    /**
     * Published papers that cover a chapter (ticked by the teacher, or with an exercise tagged with it), newest
     * first, for the lesson page. The caller has checked access to the lesson.
     */
    @Transactional(readOnly = true)
    public List<ExamSummaryDto> chapterExams(Long curriculumId, Long chapterId) {
        return examRepository.findByCurriculumIdAndStatusOrderByYearDescSessionAsc(curriculumId, ContentStatus.PUBLISHED).stream()
                .filter(e -> e.getChapters().stream().anyMatch(c -> chapterId.equals(c.getId()))
                        || e.getExercises().stream().anyMatch(x -> x.getChapter() != null && chapterId.equals(x.getChapter().getId())))
                .map(ExamService::toSummary)
                .toList();
    }

    private List<ExamRevisionItemDto> revisionItems(Long curriculumId, Long chapterId, UserProfile me) {
        List<Exam> exams = examRepository.findByCurriculumIdAndStatusOrderByYearDescSessionAsc(curriculumId, ContentStatus.PUBLISHED);
        if (exams.isEmpty()) {
            return List.of();
        }
        Instant now = Instant.now();
        Set<Long> hidden = sessionRepository
                .findByStudentIdAndExamIdInAndFinishedAtIsNull(me.getId(), exams.stream().map(Exam::getId).toList()).stream()
                .filter(s -> s.isOpen(now)).map(s -> s.getExam().getId()).collect(Collectors.toSet());
        return exams.stream()
                .flatMap(e -> e.getExercises().stream()
                        .filter(x -> chapterId == null || (x.getChapter() != null && chapterId.equals(x.getChapter().getId())))
                        .map(x -> new ExamRevisionItemDto(e.getId(), e.getTitle(), e.getYear(), toDto(x, !hidden.contains(e.getId())))))
                .toList();
    }

    /** Starts a mock exam (or returns the one already running). The countdown is the paper's official duration. */
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public ExamPracticeDto startSession(Long id) {
        UserProfile me = currentUserService.require();
        Exam exam = findReadable(id, me);
        Instant now = Instant.now();
        if (!hasOpenSession(exam, me)) {
            ExamSession s = new ExamSession();
            s.setExam(exam);
            s.setStudent(me);
            s.setStartedAt(now);
            s.setDeadlineAt(exam.getDurationMinutes() == null ? null : now.plus(Duration.ofMinutes(exam.getDurationMinutes())));
            sessionRepository.saveAndFlush(s);
        }
        return toPractice(exam, me);
    }

    /** Hands the paper in: the solution becomes visible. */
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public ExamPracticeDto finishSession(Long sessionId) {
        UserProfile me = currentUserService.require();
        ExamSession s = findOwnSession(sessionId, me);
        Instant now = Instant.now();
        if (s.getFinishedAt() == null) {
            s.setFinishedAt(now.isBefore(s.endsAt()) ? now : s.endsAt());
        }
        sessionRepository.flush();
        return toPractice(s.getExam(), me);
    }

    /** Self-assessment against the solution, exercise by exercise, once the mock exam is over. */
    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public ExamPracticeDto scoreSession(Long sessionId, Map<Long, BigDecimal> scores) {
        UserProfile me = currentUserService.require();
        ExamSession s = findOwnSession(sessionId, me);
        if (s.isOpen(Instant.now())) {
            throw BusinessException.conflict("Terminez d'abord votre examen blanc");
        }
        Map<Long, ExamExercise> exercises = s.getExam().getExercises().stream()
                .collect(Collectors.toMap(ExamExercise::getId, Function.identity()));
        Map<String, BigDecimal> kept = new LinkedHashMap<>();
        BigDecimal total = BigDecimal.ZERO;
        for (Map.Entry<Long, BigDecimal> entry : scores.entrySet()) {
            ExamExercise x = exercises.get(entry.getKey());
            BigDecimal points = entry.getValue();
            if (x == null || x.getPoints() == null || points == null) {
                continue;
            }
            if (points.signum() < 0 || points.compareTo(x.getPoints()) > 0) {
                throw BusinessException.badRequest("« " + x.getTitle() + " » est noté sur "
                        + x.getPoints().stripTrailingZeros().toPlainString() + " points");
            }
            kept.put(String.valueOf(x.getId()), points);
            total = total.add(points);
        }
        s.setScores(kept);
        s.setScore(kept.isEmpty() ? null : total);
        s.setMaxScore(kept.isEmpty() ? null : exercises.values().stream().map(ExamExercise::getPoints)
                .filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add));
        sessionRepository.flush();
        return toPractice(s.getExam(), me);
    }

    private ExamSession findOwnSession(Long sessionId, UserProfile me) {
        ExamSession s = sessionRepository.findById(sessionId).orElseThrow(() -> new NotFoundException("Exam session", sessionId));
        if (!s.getStudent().getId().equals(me.getId())) {
            throw new ForbiddenException("Cet examen blanc ne vous appartient pas");
        }
        return s;
    }

    private boolean hasOpenSession(Exam exam, UserProfile me) {
        Instant now = Instant.now();
        return sessionRepository.findByStudentIdAndExamIdInAndFinishedAtIsNull(me.getId(), List.of(exam.getId())).stream()
                .anyMatch(s -> s.isOpen(now));
    }

    /** Teachers of the curriculum and administrators see every status; students only published exams they may study. */
    private Exam findReadable(Long id, UserProfile me) {
        Exam exam = find(id);
        if (!canEdit(exam.getCurriculum(), me)) {
            if (exam.getStatus() != ContentStatus.PUBLISHED) {
                throw new NotFoundException("Exam", id);
            }
            accessPolicy.assertCanStudyCurriculum(exam.getCurriculum(), me);
        }
        return exam;
    }

    private ExamPracticeDto toPractice(Exam e, UserProfile me) {
        Instant now = Instant.now();
        List<ExamSession> sessions = sessionRepository.findByExamIdAndStudentIdOrderByStartedAtDesc(e.getId(), me.getId());
        ExamSession current = sessions.stream().filter(s -> s.isOpen(now)).findFirst().orElse(null);
        boolean visible = current == null;
        return new ExamPracticeDto(e.getId(), e.getCurriculum().getId(), e.getCurriculum().getTitle(), e.getKind(), e.getYear(),
                e.getSession(), e.getTitle(), e.getDurationMinutes(), e.getSubjectKey() != null, e.getSubjectSizeBytes(),
                e.getSolutionKey() != null, e.getSolutionSizeBytes(), e.getSolutionVideoUrl() != null, visible, now,
                e.getExercises().stream().map(x -> toDto(x, visible)).toList(),
                current == null ? null : toDto(current, now),
                sessions.stream().filter(s -> !s.isOpen(now)).map(s -> toDto(s, now)).toList());
    }

    private static ExamSessionDto toDto(ExamSession s, Instant now) {
        boolean open = s.isOpen(now);
        return new ExamSessionDto(s.getId(), s.getExam().getId(), s.getStartedAt(), s.getDeadlineAt(), open ? null : s.endedAt(),
                open, s.getScores() == null ? Map.of() : s.getScores(), s.getScore(), s.getMaxScore());
    }

    private static ExamExerciseDto toDto(ExamExercise x, boolean withSolution) {
        Chapter chapter = x.getChapter();
        return new ExamExerciseDto(x.getId(), x.getPosition(), x.getTitle(), chapter == null ? null : chapter.getId(),
                chapter == null ? null : chapter.getTitle(), x.getPoints(), x.getStatement(),
                withSolution ? x.getSolution() : null, x.getSolution() != null);
    }

    // ------------------------------------------------------------------ helpers

    private void apply(Exam exam, ExamRequest r) {
        if (r.chapterIds() != null) {
            Map<Long, Chapter> allowed = chapterRepository.findByCurriculum(exam.getCurriculum().getId()).stream()
                    .collect(Collectors.toMap(Chapter::getId, c -> c));
            Set<Chapter> chosen = new HashSet<>();
            for (Long id : r.chapterIds()) {
                Chapter c = allowed.get(id);
                if (c == null) {
                    throw BusinessException.badRequest("Ce chapitre n'appartient pas au programme de l'examen");
                }
                chosen.add(c);
            }
            exam.getChapters().clear();
            exam.getChapters().addAll(chosen);
        }
        exam.setDurationMinutes(r.durationMinutes());
        exam.setKind(r.kind());
        exam.setYear(r.year());
        if (r.kind() == ExamKind.CONTROL) {
            if (r.semesterNumber() == null || r.controlNumber() == null) {
                throw BusinessException.badRequest("Choisissez le semestre et le numéro du contrôle");
            }
            exam.setSemester(semesterRepository.findByCurriculumIdAndNumber(exam.getCurriculum().getId(), r.semesterNumber())
                    .orElseThrow(() -> BusinessException.badRequest("Ce semestre n'existe pas")));
            exam.setControlNumber(r.controlNumber());
            exam.setSession(com.mathacademy.enums.ExamSession.NORMAL);
        } else {
            exam.setSemester(null);
            exam.setControlNumber(null);
            exam.setSession(r.session());
        }
        exam.setCustomTitle(StringUtils.hasText(r.title()) ? r.title().trim() : null);
        exam.setSolutionVideoUrl(StringUtils.hasText(r.solutionVideoUrl()) ? r.solutionVideoUrl().trim() : null);
    }

    private boolean canEdit(Curriculum curriculum, UserProfile me) {
        return accessPolicy.canEditCurriculum(curriculum, me);
    }

    private void assertCanEdit(Curriculum curriculum, UserProfile me) {
        if (!canEdit(curriculum, me)) {
            throw new ForbiddenException("Vous ne pouvez gérer les examens et contrôles que des programmes où vous enseignez");
        }
    }

    private Exam find(Long id) {
        Exam exam = examRepository.findById(id).orElseThrow(() -> new NotFoundException("Exam", id));
        if (exam.getCurriculum().isDeleted()) {
            throw new NotFoundException("Exam", id);
        }
        return exam;
    }

    private Exam findEditable(Long id) {
        Exam exam = find(id);
        assertCanEdit(exam.getCurriculum(), currentUserService.require());
        if (exam.getStatus() == ContentStatus.PENDING) {
            throw BusinessException.conflict("Cet examen est en cours de validation. Retirez-le pour le modifier.");
        }
        return exam;
    }

    private static ExamDto toDto(Exam e) {
        return new ExamDto(e.getId(), e.getCurriculum().getId(), e.getCurriculum().getTitle(), e.getKind(),
                e.getSemester() == null ? null : e.getSemester().getId(),
                e.getSemester() == null ? null : e.getSemester().getNumber(), e.getControlNumber(), e.getYear(),
                e.getSession(), e.getTitle(), e.getCustomTitle(), e.getSubjectFilename(), e.getSubjectSizeBytes(),
                e.getSolutionFilename(), e.getSolutionSizeBytes(), e.getSolutionVideoUrl(), e.getStatus(), e.getReviewComment(),
                e.getAuthor().getFullName(), e.getUpdatedAt(), e.getDurationMinutes(),
                e.getExercises().stream().map(x -> toDto(x, true)).toList(),
                e.getChapters().stream().map(Chapter::getId).sorted().toList());
    }

    private static ExamSummaryDto toSummary(Exam e) {
        return new ExamSummaryDto(e.getId(), e.getKind(), e.getSemester() == null ? null : e.getSemester().getNumber(),
                e.getControlNumber(), e.getYear(), e.getSession(), e.getTitle(), e.getSubjectKey() != null,
                e.getSolutionKey() != null, e.getSolutionVideoUrl() != null, e.getSubjectSizeBytes(), e.getSolutionSizeBytes(),
                e.getDurationMinutes(), e.getExercises().size());
    }
}
