package com.mathacademy.service;

import com.mathacademy.dto.LessonAnswerDto;
import com.mathacademy.dto.LessonQuestionDto;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonAnswer;
import com.mathacademy.entity.LessonQuestion;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.exception.ForbiddenException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.repository.LessonAnswerRepository;
import com.mathacademy.repository.LessonQuestionRepository;
import com.mathacademy.repository.TeacherAssignmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

/**
 * Questions and answers under a lesson. Everyone who can study the lesson reads them and may answer; students ask.
 * The lesson's teacher is notified of a new question, the asker of each answer. A question counts as answered once
 * the teacher (or an administrator) has replied. Authors delete their own posts; the teacher moderates.
 */
@Service
@RequiredArgsConstructor
public class DiscussionService {

    private final LessonQuestionRepository questionRepository;
    private final LessonAnswerRepository answerRepository;
    private final TeacherAssignmentRepository assignmentRepository;
    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public List<LessonQuestionDto> forLesson(Long lessonId) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanStudyLesson(lesson, me);
        boolean moderator = accessPolicy.canEditLesson(lesson, me);
        return questionRepository.findByLessonIdOrderByCreatedAtDesc(lessonId).stream()
                .map(q -> toDto(q, me, moderator)).toList();
    }

    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public LessonQuestionDto ask(Long lessonId, String body) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanStudyLesson(lesson, me);
        LessonQuestion q = new LessonQuestion();
        q.setLesson(lesson);
        q.setAuthor(me);
        q.setBody(body.trim());
        questionRepository.saveAndFlush(q);
        assignmentRepository.findByCurriculumIdAndRevokedAtIsNull(lesson.getCurriculum().getId()).ifPresent(a ->
                notificationService.notify(a.getTeacher(), NotificationType.CONTENT, "Nouvelle question",
                        me.getFullName() + " a posé une question sur « " + lesson.getTitle() + " ».", link(lesson)));
        return toDto(q, me, false);
    }

    @Transactional
    public LessonQuestionDto answer(Long questionId, String body) {
        UserProfile me = currentUserService.require();
        LessonQuestion q = find(questionId);
        Lesson lesson = q.getLesson();
        accessPolicy.assertCanStudyLesson(lesson, me);
        boolean moderator = accessPolicy.canEditLesson(lesson, me);
        LessonAnswer a = new LessonAnswer();
        a.setQuestion(q);
        a.setAuthor(me);
        a.setBody(body.trim());
        a.setByTeacher(moderator);
        answerRepository.saveAndFlush(a);
        q.getAnswers().add(a);
        if (!q.getAuthor().getId().equals(me.getId())) {
            notificationService.notify(q.getAuthor(), NotificationType.CONTENT, "Réponse à votre question",
                    (moderator ? "Votre enseignant a répondu" : me.getFullName() + " a répondu")
                            + " à votre question sur « " + lesson.getTitle() + " ».", link(lesson));
        }
        return toDto(q, me, moderator);
    }

    @Transactional
    public void deleteQuestion(Long questionId) {
        UserProfile me = currentUserService.require();
        LessonQuestion q = find(questionId);
        assertCanDelete(q.getAuthor(), q.getLesson(), me);
        q.markDeleted();
    }

    @Transactional
    public void deleteAnswer(Long answerId) {
        UserProfile me = currentUserService.require();
        LessonAnswer a = answerRepository.findById(answerId).orElseThrow(() -> new NotFoundException("Answer", answerId));
        assertCanDelete(a.getAuthor(), a.getQuestion().getLesson(), me);
        a.markDeleted();
    }

    /** Questions on the caller's lessons (every lesson for administrators): those waiting for the teacher first. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<LessonQuestionDto> forTeacher() {
        UserProfile me = currentUserService.require();
        return questionRepository.findForTeacher(currentUserService.isAdmin() ? null : me.getId()).stream()
                .map(q -> toDto(q, me, true))
                .sorted(Comparator.comparing(LessonQuestionDto::answered))
                .toList();
    }

    private LessonQuestion find(Long id) {
        LessonQuestion q = questionRepository.findById(id).orElseThrow(() -> new NotFoundException("Question", id));
        if (q.getLesson().isDeleted()) {
            throw new NotFoundException("Question", id);
        }
        return q;
    }

    private void assertCanDelete(UserProfile author, Lesson lesson, UserProfile me) {
        if (!author.getId().equals(me.getId()) && !accessPolicy.canEditLesson(lesson, me)) {
            throw new ForbiddenException("Vous ne pouvez supprimer que vos propres messages");
        }
    }

    private static String link(Lesson lesson) {
        return "/student/lessons/" + lesson.getId() + "#questions";
    }

    private static LessonQuestionDto toDto(LessonQuestion q, UserProfile me, boolean moderator) {
        boolean mine = q.getAuthor().getId().equals(me.getId());
        List<LessonAnswerDto> answers = q.getAnswers().stream().filter(a -> !a.isDeleted()).map(a -> {
            boolean own = a.getAuthor().getId().equals(me.getId());
            return new LessonAnswerDto(a.getId(), a.getAuthor().getFullName(), a.isByTeacher(), own, own || moderator, a.getBody(),
                    a.getCreatedAt());
        }).toList();
        Lesson lesson = q.getLesson();
        return new LessonQuestionDto(q.getId(), lesson.getId(), lesson.getTitle(), lesson.getCurriculum().getTitle(),
                q.getAuthor().getFullName(), mine, mine || moderator, answers.stream().anyMatch(LessonAnswerDto::byTeacher),
                q.getBody(), q.getCreatedAt(), answers);
    }
}
