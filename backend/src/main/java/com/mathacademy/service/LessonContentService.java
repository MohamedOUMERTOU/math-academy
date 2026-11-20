package com.mathacademy.service;

import com.mathacademy.dto.ExamSummaryDto;
import com.mathacademy.dto.ExerciseDto;
import com.mathacademy.dto.LessonContentDto;
import com.mathacademy.dto.LessonContextDto;
import com.mathacademy.dto.LessonWorkspaceDto;
import com.mathacademy.dto.ReviewQueueItemDto;
import com.mathacademy.dto.TipInput;
import com.mathacademy.entity.ContentReview;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.LessonSeries;
import com.mathacademy.entity.LessonTip;
import com.mathacademy.entity.Resource;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.TipTarget;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.enums.ResourceType;
import com.mathacademy.enums.ReviewDecision;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.ContentMapper;
import com.mathacademy.repository.ContentReviewRepository;
import com.mathacademy.repository.LessonContentRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Versioned lesson content and its publication workflow:
 * <pre>
 * DRAFT --submit--> PENDING --approve--> PUBLISHED --(newer version published)--> ARCHIVED
 *   ^                  |reject
 *   +----- edit ---- REJECTED
 * </pre>
 * With {@code content.approval-required=false}, submit publishes immediately. Editing a published lesson
 * creates version n+1 as a copy, so students keep seeing version n until n+1 is published.
 */
@Service
@RequiredArgsConstructor
public class LessonContentService {

    static final Set<ContentStatus> WORKING = EnumSet.of(ContentStatus.DRAFT, ContentStatus.PENDING, ContentStatus.REJECTED);

    private final LessonContentRepository contentRepository;
    private final ContentReviewRepository reviewRepository;
    private final UserProfileRepository userProfileRepository;
    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final SettingsService settingsService;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final ExerciseService exerciseService;
    private final QuizService quizService;
    private final ExamService examService;

    // ------------------------------------------------------------------ teacher

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public LessonWorkspaceDto workspace(Long lessonId) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);
        return toWorkspace(lesson);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto saveDraft(Long lessonId, String bodyMarkdown) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);
        LessonContent working = editableWorkingVersion(lesson, me);
        working.setBodyMarkdown(bodyMarkdown);
        contentRepository.saveAndFlush(working);
        return toWorkspace(lesson);
    }

    /**
     * Replaces the tips of the working version (a new draft is started from the published one if needed).
     * A tip may target the course, a series of this lesson, a published exam paper of its chapter, or an online exercise.
     */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto saveTips(Long lessonId, List<TipInput> tips) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);
        Set<Long> exercises = exerciseService.forLesson(lessonId).stream().map(ExerciseDto::id).collect(Collectors.toSet());
        Set<Long> exams = examService.chapterExams(lesson.getCurriculum().getId(), lesson.getChapter().getId())
                .stream().map(ExamSummaryDto::id).collect(Collectors.toSet());
        LessonContent working = editableWorkingVersion(lesson, me);
        working.getTips().clear();
        int position = 1;
        for (TipInput in : tips) {
            Long targetId = switch (in.targetType()) {
                case COURSE -> null;
                case SERIES -> resolveSeries(working, in.targetId()).getId();
                case EXAM -> requireTarget(in.targetId(), exams, "Ce sujet d'examen ne porte pas sur le chapitre de la leçon");
                case EXERCISE -> requireTarget(in.targetId(), exercises, "Cet exercice n'appartient pas à la leçon");
            };
            LessonTip tip = new LessonTip();
            tip.setLessonContent(working);
            tip.setPosition(position++);
            tip.setTargetType(in.targetType());
            tip.setTargetId(targetId);
            tip.setBody(in.body().trim());
            working.getTips().add(tip);
        }
        contentRepository.saveAndFlush(working);
        return toWorkspace(lesson);
    }

    private static Long requireTarget(Long id, Set<Long> allowed, String message) {
        if (id == null || !allowed.contains(id)) {
            throw BusinessException.badRequest(message);
        }
        return id;
    }

    /** Sends the working version for review, or publishes it directly when approval is disabled. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto submit(Long lessonId) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);
        LessonContent working = workingVersion(lessonId)
                .orElseThrow(() -> BusinessException.badRequest("Aucun brouillon à soumettre"));
        if (!working.isEditable()) {
            throw BusinessException.conflict("Cette version est déjà en cours de validation");
        }
        if (!hasCourse(working)) {
            throw BusinessException.badRequest("Ajoutez le cours en PDF (ou rédigez son texte) avant de le soumettre");
        }
        working.setSubmittedAt(Instant.now());
        working.setReviewComment(null);

        if (settingsService.approvalRequired()) {
            working.setStatus(ContentStatus.PENDING);
            contentRepository.saveAndFlush(working);
            auditService.record("CONTENT_SUBMITTED", "LessonContent", working.getId(), details(working));
            notificationService.notifyAdmins(NotificationType.CONTENT, "Contenu à valider",
                    me.getFullName() + " a soumis « " + lesson.getTitle() + " » (version " + working.getVersion() + ").",
                    "/admin/reviews");
        } else {
            publish(working);
            saveReview(working, me, ReviewDecision.APPROVED, null, true);
            auditService.record("CONTENT_PUBLISHED", "LessonContent", working.getId(), details(working));
        }
        return toWorkspace(lesson);
    }

    /** Takes a PENDING version back to DRAFT so the teacher can keep editing it. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public LessonWorkspaceDto withdraw(Long lessonId) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);
        LessonContent working = workingVersion(lessonId)
                .filter(c -> c.getStatus() == ContentStatus.PENDING)
                .orElseThrow(() -> BusinessException.badRequest("Aucune soumission à retirer"));
        working.setStatus(ContentStatus.DRAFT);
        working.setSubmittedAt(null);
        contentRepository.saveAndFlush(working);
        auditService.record("CONTENT_WITHDRAWN", "LessonContent", working.getId(), details(working));
        return toWorkspace(lesson);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<LessonContentDto> versions(Long lessonId) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);
        return contentRepository.findByLessonIdOrderByVersionDesc(lessonId).stream().map(ContentMapper::toDto).toList();
    }

    // ------------------------------------------------------------------ admin review

    /** Everything waiting for an administrator: lesson content versions, exercises and quizzes, oldest first. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<ReviewQueueItemDto> reviewQueue() {
        List<ReviewQueueItemDto> items = new ArrayList<>();
        for (LessonContent c : contentRepository.findByStatus(ContentStatus.PENDING, Pageable.unpaged())) {
            items.add(new ReviewQueueItemDto("CONTENT", c.getId(), c.getLesson().getTitle(), c.getVersion(),
                    ContentMapper.context(c.getLesson()), c.getAuthor().getFullName(), c.getSubmittedAt()));
        }
        exerciseService.pending().forEach(e -> items.add(new ReviewQueueItemDto("EXERCISE", e.getId(), e.getTitle(), null,
                ContentMapper.context(e.getLesson()), e.getAuthor().getFullName(), e.getSubmittedAt())));
        quizService.pending().forEach(q -> items.add(new ReviewQueueItemDto("QUIZ", q.getId(), q.getTitle(), null,
                ContentMapper.context(q.getLesson()), q.getAuthor().getFullName(), q.getSubmittedAt())));
        examService.pending().forEach(x -> items.add(new ReviewQueueItemDto("EXAM", x.getId(), x.getTitle(), null,
                new LessonContextDto(null, x.getTitle(), null, null, null, null, null,
                        x.getCurriculum().getId(), x.getCurriculum().getTitle()),
                x.getAuthor().getFullName(), x.getSubmittedAt())));
        items.sort(Comparator.comparing(ReviewQueueItemDto::submittedAt, Comparator.nullsLast(Comparator.naturalOrder())));
        return items;
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public LessonContentDto get(Long contentId) {
        return ContentMapper.toDto(findContent(contentId));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public LessonContentDto approve(Long contentId) {
        UserProfile admin = currentUserService.require();
        LessonContent content = findPending(contentId);
        publish(content);
        saveReview(content, admin, ReviewDecision.APPROVED, null, false);
        auditService.record("CONTENT_APPROVED", "LessonContent", contentId, details(content));
        notificationService.notify(content.getAuthor(), NotificationType.CONTENT, "Contenu publié",
                "« " + content.getLesson().getTitle() + " » (version " + content.getVersion() + ") est maintenant visible par les élèves.",
                "/teacher/lessons/" + content.getLesson().getId());
        return ContentMapper.toDto(content);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public LessonContentDto reject(Long contentId, String comment) {
        UserProfile admin = currentUserService.require();
        LessonContent content = findPending(contentId);
        content.setStatus(ContentStatus.REJECTED);
        content.setReviewComment(comment.trim());
        contentRepository.saveAndFlush(content);
        saveReview(content, admin, ReviewDecision.REJECTED, comment.trim(), false);
        auditService.record("CONTENT_REJECTED", "LessonContent", contentId, details(content));
        notificationService.notify(content.getAuthor(), NotificationType.CONTENT, "Modifications demandées",
                "« " + content.getLesson().getTitle() + " » : " + comment.trim(),
                "/teacher/lessons/" + content.getLesson().getId());
        return ContentMapper.toDto(content);
    }

    // ------------------------------------------------------------------ shared with ResourceService / LearningService

    Optional<LessonContent> workingVersion(Long lessonId) {
        return contentRepository.findFirstByLessonIdAndStatusIn(lessonId, WORKING);
    }

    Optional<LessonContent> publishedVersion(Long lessonId) {
        return contentRepository.findByLessonIdAndStatus(lessonId, ContentStatus.PUBLISHED);
    }

    /**
     * The version the teacher may change: the current DRAFT/REJECTED one (a REJECTED version goes back to DRAFT),
     * or a new DRAFT copied from the published version. A PENDING version is locked until withdrawn or reviewed.
     */
    LessonContent editableWorkingVersion(Lesson lesson, UserProfile me) {
        Optional<LessonContent> existing = workingVersion(lesson.getId());
        if (existing.isPresent()) {
            LessonContent working = existing.get();
            if (working.getStatus() == ContentStatus.PENDING) {
                throw BusinessException.conflict("Cette version est en cours de validation. Retirez-la pour la modifier.");
            }
            working.setStatus(ContentStatus.DRAFT);
            return working;
        }
        LessonContent draft = new LessonContent();
        draft.setLesson(lesson);
        draft.setVersion(contentRepository.maxVersion(lesson.getId()) + 1);
        draft.setStatus(ContentStatus.DRAFT);
        draft.setAuthor(userProfileRepository.getReferenceById(me.getId()));
        Optional<LessonContent> published = publishedVersion(lesson.getId());
        Map<Long, LessonSeries> seriesCopies = new HashMap<>();
        published.ifPresent(source -> {
            draft.setBodyMarkdown(source.getBodyMarkdown());
            Map<Long, Resource> files = new HashMap<>();
            for (Resource r : source.getResources()) {
                Resource copy = r.copyTo(draft);
                files.put(r.getId(), copy);
                draft.getResources().add(copy);
            }
            for (LessonSeries s : source.getSeries()) {
                LessonSeries copy = new LessonSeries();
                copy.setLessonContent(draft);
                copy.setPosition(s.getPosition());
                copy.setTitle(s.getTitle());
                copy.setDifficulty(s.getDifficulty());
                copy.setStatement(s.getStatement() == null ? null : files.get(s.getStatement().getId()));
                copy.setSolution(s.getSolution() == null ? null : files.get(s.getSolution().getId()));
                seriesCopies.put(s.getId(), copy);
                draft.getSeries().add(copy);
            }
        });
        LessonContent saved = contentRepository.saveAndFlush(draft);
        published.ifPresent(source -> {
            for (LessonTip tip : source.getTips()) {
                LessonTip copy = tip.copyTo(saved);
                if (tip.getTargetType() == TipTarget.SERIES) {
                    LessonSeries target = seriesCopies.get(tip.getTargetId());
                    if (target == null) {
                        continue;
                    }
                    copy.setTargetId(target.getId());
                }
                saved.getTips().add(copy);
            }
        });
        return contentRepository.saveAndFlush(saved);
    }

    // ------------------------------------------------------------------ helpers

    /** Archives the current published version, then publishes this one (flush order respects the unique indexes). */
    private void publish(LessonContent content) {
        Instant now = Instant.now();
        publishedVersion(content.getLesson().getId()).ifPresent(previous -> {
            previous.setStatus(ContentStatus.ARCHIVED);
            contentRepository.saveAndFlush(previous);
        });
        content.setStatus(ContentStatus.PUBLISHED);
        content.setPublishedAt(now);
        content.setReviewComment(null);
        contentRepository.saveAndFlush(content);
    }

    private void saveReview(LessonContent content, UserProfile reviewer, ReviewDecision decision, String comment,
                            boolean automatic) {
        ContentReview review = new ContentReview();
        review.setLessonContent(content);
        review.setReviewer(userProfileRepository.getReferenceById(reviewer.getId()));
        review.setDecision(decision);
        review.setComment(comment);
        review.setAutomatic(automatic);
        reviewRepository.save(review);
    }

    /**
     * The series of the working version that {@code seriesId} designates. The id may be one of the published
     * version's series (the page showed it before the draft existed): its copy has the same position.
     */
    LessonSeries resolveSeries(LessonContent working, Long seriesId) {
        if (seriesId == null) {
            throw BusinessException.badRequest("Série introuvable");
        }
        for (LessonSeries s : working.getSeries()) {
            if (seriesId.equals(s.getId())) {
                return s;
            }
        }
        Integer position = publishedVersion(working.getLesson().getId()).stream()
                .flatMap(p -> p.getSeries().stream()).filter(s -> seriesId.equals(s.getId()))
                .map(LessonSeries::getPosition).findFirst()
                .orElseThrow(() -> BusinessException.badRequest("Cette série n'appartient pas à la leçon"));
        return working.getSeries().stream().filter(s -> position.equals(s.getPosition())).findFirst()
                .orElseThrow(() -> BusinessException.badRequest("Cette série n'appartient pas à la leçon"));
    }

    /** A lesson has a course once it has a PDF of the course (not a series file) or a written text. */
    private static boolean hasCourse(LessonContent content) {
        if (StringUtils.hasText(content.getBodyMarkdown())) {
            return true;
        }
        Set<Long> seriesFiles = content.seriesResourceIds();
        return content.getResources().stream()
                .anyMatch(r -> r.getType() == ResourceType.PDF && !seriesFiles.contains(r.getId()));
    }

    LessonWorkspaceDto workspaceOf(Lesson lesson) {
        return toWorkspace(lesson);
    }

    private LessonWorkspaceDto toWorkspace(Lesson lesson) {
        return new LessonWorkspaceDto(ContentMapper.context(lesson),
                ContentMapper.toDto(publishedVersion(lesson.getId()).orElse(null)),
                ContentMapper.toDto(workingVersion(lesson.getId()).orElse(null)),
                settingsService.approvalRequired(),
                reviewRepository.findByLessonContentLessonIdOrderByCreatedAtDesc(lesson.getId()).stream()
                        .map(ContentMapper::toReviewDto).toList(),
                exerciseService.forLesson(lesson.getId()),
                quizService.forLesson(lesson.getId()),
                examService.chapterExams(lesson.getCurriculum().getId(), lesson.getChapter().getId()));
    }

    private LessonContent findContent(Long id) {
        return contentRepository.findById(id).orElseThrow(() -> new NotFoundException("Content", id));
    }

    private LessonContent findPending(Long id) {
        LessonContent content = findContent(id);
        if (content.getStatus() != ContentStatus.PENDING) {
            throw BusinessException.badRequest("Seul un contenu soumis (en attente) peut être validé");
        }
        if (content.getLesson().isDeleted()) {
            throw new NotFoundException("Lesson", content.getLesson().getId());
        }
        return content;
    }

    private static Map<String, Object> details(LessonContent c) {
        return Map.of("lessonId", c.getLesson().getId(), "version", c.getVersion());
    }
}
