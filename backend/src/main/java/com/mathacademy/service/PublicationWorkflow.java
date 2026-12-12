package com.mathacademy.service;

import com.mathacademy.entity.ContentReview;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.ChapterSeries;
import com.mathacademy.entity.ChapterTip;
import com.mathacademy.entity.Exam;
import com.mathacademy.entity.Exercise;
import com.mathacademy.entity.Quiz;
import com.mathacademy.entity.Reviewable;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ExamKind;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.enums.ReviewDecision;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.repository.ContentReviewRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Map;

/**
 * DRAFT → PENDING → PUBLISHED / REJECTED for exercises, quizzes, exam papers, series and tips (lesson content has its own
 * versioned flow in {@link LessonContentService}). When the item's programme does not require approval, submitting publishes directly.
 */
@Component
@RequiredArgsConstructor
public class PublicationWorkflow {

    private final ContentReviewRepository reviewRepository;
    private final AccessPolicy accessPolicy;
    private final UserProfileRepository userProfileRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;

    public void submit(Reviewable item, UserProfile me) {
        if (item.getStatus() != ContentStatus.DRAFT && item.getStatus() != ContentStatus.REJECTED) {
            throw BusinessException.conflict("Seul un brouillon peut être soumis (statut actuel : " + item.getStatus() + ")");
        }
        item.setSubmittedAt(Instant.now());
        item.setReviewComment(null);
        if (accessPolicy.needsApproval(curriculumOf(item))) {
            item.setStatus(ContentStatus.PENDING);
            auditService.record(kind(item) + "_SUBMITTED", entityType(item), item.getId(), details(item));
            notificationService.notifyAdmins(NotificationType.CONTENT, "Contenu à valider",
                    me.getFullName() + " a soumis " + label(item) + " « " + item.getTitle() + " ».", "/admin/reviews");
        } else {
            publish(item);
            saveReview(item, me, ReviewDecision.APPROVED, null, true);
            auditService.record(kind(item) + "_PUBLISHED", entityType(item), item.getId(), details(item));
        }
    }

    public void withdraw(Reviewable item) {
        if (item.getStatus() != ContentStatus.PENDING) {
            throw BusinessException.badRequest("Aucune soumission à retirer");
        }
        item.setStatus(ContentStatus.DRAFT);
        item.setSubmittedAt(null);
    }

    public void approve(Reviewable item, UserProfile admin) {
        assertPending(item);
        publish(item);
        saveReview(item, admin, ReviewDecision.APPROVED, null, false);
        auditService.record(kind(item) + "_APPROVED", entityType(item), item.getId(), details(item));
        notificationService.notify(item.getAuthor(), NotificationType.CONTENT, "Contenu publié",
                capitalize(label(item)) + " « " + item.getTitle() + " » est maintenant visible par les élèves.", teacherLink(item));
    }

    public void reject(Reviewable item, UserProfile admin, String comment) {
        assertPending(item);
        item.setStatus(ContentStatus.REJECTED);
        item.setReviewComment(comment.trim());
        saveReview(item, admin, ReviewDecision.REJECTED, comment.trim(), false);
        auditService.record(kind(item) + "_REJECTED", entityType(item), item.getId(), details(item));
        notificationService.notify(item.getAuthor(), NotificationType.CONTENT, "Modifications demandées",
                "« " + item.getTitle() + " » : " + comment.trim(), teacherLink(item));
    }

    static String kind(Reviewable item) {
        if (item instanceof Quiz) {
            return "QUIZ";
        }
        if (item instanceof ChapterSeries) {
            return "SERIES";
        }
        if (item instanceof ChapterTip) {
            return "TIP";
        }
        return item instanceof Exam ? "EXAM" : "EXERCISE";
    }

    private void publish(Reviewable item) {
        item.setStatus(ContentStatus.PUBLISHED);
        item.setPublishedAt(Instant.now());
        item.setReviewComment(null);
    }

    private void saveReview(Reviewable item, UserProfile reviewer, ReviewDecision decision, String comment, boolean automatic) {
        ContentReview review = new ContentReview();
        if (item instanceof Exercise e) {
            review.setExercise(e);
        } else if (item instanceof Quiz q) {
            review.setQuiz(q);
        } else if (item instanceof Exam x) {
            review.setExam(x);
        } else if (item instanceof ChapterSeries x) {
            review.setSeries(x);
        } else if (item instanceof ChapterTip x) {
            review.setTip(x);
        }
        review.setReviewer(userProfileRepository.getReferenceById(reviewer.getId()));
        review.setDecision(decision);
        review.setComment(comment);
        review.setAutomatic(automatic);
        reviewRepository.save(review);
    }

    private static void assertPending(Reviewable item) {
        if (item.getStatus() != ContentStatus.PENDING) {
            throw BusinessException.badRequest("Seuls les éléments soumis (en attente) peuvent être validés");
        }
    }

    private static String entityType(Reviewable item) {
        return switch (kind(item)) {
            case "QUIZ" -> "Quiz";
            case "EXAM" -> "Exam";
            case "SERIES" -> "ChapterSeries";
            case "TIP" -> "ChapterTip";
            default -> "Exercise";
        };
    }

    private static String label(Reviewable item) {
        return switch (kind(item)) {
            case "QUIZ" -> "le quiz";
            case "EXAM" -> item instanceof Exam x && x.getKind() == ExamKind.CONTROL ? "le contrôle" : "l'examen";
            case "SERIES" -> "la série d'exercices";
            case "TIP" -> "l'astuce";
            default -> "l'exercice";
        };
    }

    private static String capitalize(String s) {
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private static String teacherLink(Reviewable item) {
        Chapter chapter = item instanceof Exercise e ? e.getChapter()
                : item instanceof Quiz q ? q.getChapter()
                : item instanceof ChapterSeries x ? x.getChapter()
                : item instanceof ChapterTip t ? t.getChapter() : null;
        return chapter == null ? "/teacher/exams" : "/teacher/chapters/" + chapter.getId();
    }

    private static Curriculum curriculumOf(Reviewable item) {
        if (item instanceof Exam x) {
            return x.getCurriculum();
        }
        Chapter chapter = item instanceof Exercise e ? e.getChapter()
                : item instanceof Quiz q ? q.getChapter()
                : item instanceof ChapterSeries s ? s.getChapter()
                : ((ChapterTip) item).getChapter();
        return chapter.getCurriculum();
    }

    private static Map<String, Object> details(Reviewable item) {
        if (item instanceof Exam x) {
            return Map.of("curriculumId", x.getCurriculum().getId(), "title", x.getTitle());
        }
        Long chapterId = item instanceof Exercise e ? e.getChapter().getId()
                : item instanceof Quiz q ? q.getChapter().getId()
                : item instanceof ChapterSeries x ? x.getChapter().getId()
                : ((ChapterTip) item).getChapter().getId();
        return Map.of("chapterId", chapterId, "title", item.getTitle());
    }
}
