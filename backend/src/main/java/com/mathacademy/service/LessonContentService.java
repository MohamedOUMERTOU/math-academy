package com.mathacademy.service;

import com.mathacademy.dto.LessonContentDto;
import com.mathacademy.dto.LessonContextDto;
import com.mathacademy.dto.LessonWorkspaceDto;
import com.mathacademy.dto.ReviewQueueItemDto;
import com.mathacademy.entity.ContentReview;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.Resource;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.enums.ResourceRole;
import com.mathacademy.enums.ResourceType;
import com.mathacademy.enums.ReviewDecision;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.ContentMapper;
import com.mathacademy.repository.ChapterSeriesRepository;
import com.mathacademy.repository.ChapterTipRepository;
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
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Versioned lesson content and its publication workflow:
 * <pre>
 * DRAFT --submit--> PENDING --approve--> PUBLISHED --(newer version published)--> ARCHIVED
 *   ^                  |reject
 *   +----- edit ---- REJECTED
 * </pre>
 * When the programme does not require approval, submit publishes immediately. Editing a published lesson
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
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final ExerciseService exerciseService;
    private final QuizService quizService;
    private final ExamService examService;
    private final ChapterSeriesRepository seriesRepository;
    private final ChapterTipRepository tipRepository;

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
            throw BusinessException.badRequest("Ajoutez le cours (un fichier PDF ou son texte) avant de soumettre la leçon");
        }
        working.setSubmittedAt(Instant.now());
        working.setReviewComment(null);

        if (lesson.getCurriculum().isContentApprovalRequired()) {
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

    /** Everything waiting for an administrator: lesson versions, exercises, quizzes, exam papers, series and tips, oldest first. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<ReviewQueueItemDto> reviewQueue() {
        List<ReviewQueueItemDto> items = new ArrayList<>();
        for (LessonContent c : contentRepository.findByStatus(ContentStatus.PENDING, Pageable.unpaged())) {
            items.add(new ReviewQueueItemDto("CONTENT", c.getId(), c.getLesson().getTitle(), c.getVersion(),
                    ContentMapper.context(c.getLesson()), c.getAuthor().getFullName(), c.getSubmittedAt()));
        }
        exerciseService.pending().forEach(e -> items.add(new ReviewQueueItemDto("EXERCISE", e.getId(), e.getTitle(), null,
                ContentMapper.context(e.getChapter()), e.getAuthor().getFullName(), e.getSubmittedAt())));
        quizService.pending().forEach(q -> items.add(new ReviewQueueItemDto("QUIZ", q.getId(), q.getTitle(), null,
                ContentMapper.context(q.getChapter()), q.getAuthor().getFullName(), q.getSubmittedAt())));
        seriesRepository.findByStatusOrderBySubmittedAtAsc(ContentStatus.PENDING).stream().filter(x -> !x.getChapter().isDeleted())
                .forEach(x -> items.add(new ReviewQueueItemDto("SERIES", x.getId(), x.getTitle(), null,
                        ContentMapper.context(x.getChapter()), x.getAuthor().getFullName(), x.getSubmittedAt())));
        tipRepository.findByStatusOrderBySubmittedAtAsc(ContentStatus.PENDING).stream().filter(x -> !x.getChapter().isDeleted())
                .forEach(x -> items.add(new ReviewQueueItemDto("TIP", x.getId(), x.getTitle(), null,
                        ContentMapper.context(x.getChapter()), x.getAuthor().getFullName(), x.getSubmittedAt())));
        examService.pending().forEach(x -> items.add(new ReviewQueueItemDto("EXAM", x.getId(), x.getTitle(), null,
                new LessonContextDto(null, x.getTitle(), null, null, null, null, null, null, null,
                        x.getSemester() == null ? null : x.getSemester().getId(),
                        x.getSemester() == null ? null : x.getSemester().getNumber(),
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
        publishedVersion(lesson.getId()).ifPresent(source -> {
            draft.setBodyMarkdown(source.getBodyMarkdown());
            for (Resource r : source.getResources()) {
                draft.getResources().add(r.copyTo(draft));
            }
        });
        return contentRepository.saveAndFlush(draft);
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

    /** A lesson has a course once it has a written text, or a PDF or video file of the course (not the summary nor the mind map). */
    private static boolean hasCourse(LessonContent content) {
        if (StringUtils.hasText(content.getBodyMarkdown())) {
            return true;
        }
        return content.getResources().stream().anyMatch(r -> r.getRole() == ResourceRole.COURSE
                && (r.getType() == ResourceType.PDF || r.getType() == ResourceType.VIDEO));
    }

    LessonWorkspaceDto workspaceOf(Lesson lesson) {
        return toWorkspace(lesson);
    }

    private LessonWorkspaceDto toWorkspace(Lesson lesson) {
        return new LessonWorkspaceDto(ContentMapper.context(lesson),
                ContentMapper.toDto(publishedVersion(lesson.getId()).orElse(null)),
                ContentMapper.toDto(workingVersion(lesson.getId()).orElse(null)),
                lesson.getCurriculum().isContentApprovalRequired(),
                reviewRepository.findByLessonContentLessonIdOrderByCreatedAtDesc(lesson.getId()).stream()
                        .map(ContentMapper::toReviewDto).toList());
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
