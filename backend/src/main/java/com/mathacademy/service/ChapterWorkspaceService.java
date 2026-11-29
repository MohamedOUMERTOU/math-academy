package com.mathacademy.service;

import com.mathacademy.dto.ChapterWorkspaceDto;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.mapper.ContentMapper;
import com.mathacademy.repository.TeacherAssignmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/** Everything the programme's teacher writes for one chapter: lessons (by course), quizzes, exercises, series, tips. */
@Service
@RequiredArgsConstructor
public class ChapterWorkspaceService {

    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final AssignmentService assignmentService;
    private final TeacherAssignmentRepository assignmentRepository;
    private final QuizService quizService;
    private final ExerciseService exerciseService;
    private final SeriesService seriesService;
    private final TipService tipService;

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public ChapterWorkspaceDto workspace(Long chapterId) {
        UserProfile me = currentUserService.require();
        Chapter chapter = curriculumService.findChapter(chapterId);
        accessPolicy.assertCanEditChapter(chapter, me);
        List<Lesson> lessons = chapter.getCourses().stream().flatMap(c -> c.getLessons().stream()).toList();
        Instant assignedAt = assignmentRepository.findByCurriculumIdAndRevokedAtIsNull(chapter.getCurriculum().getId())
                .map(a -> a.getAssignedAt()).orElse(null);
        return new ChapterWorkspaceDto(ContentMapper.context(chapter), chapter.getDescription(),
                assignmentService.lessonStates(lessons, assignedAt),
                quizService.forChapter(chapterId), exerciseService.forChapter(chapterId),
                seriesService.forChapter(chapterId), tipService.forChapter(chapterId),
                chapter.getCurriculum().isContentApprovalRequired());
    }
}
