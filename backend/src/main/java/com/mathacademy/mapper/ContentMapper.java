package com.mathacademy.mapper;

import com.mathacademy.dto.ChapterSeriesDto;
import com.mathacademy.dto.ChapterTipDto;
import com.mathacademy.dto.LessonContentDto;
import com.mathacademy.dto.LessonContextDto;
import com.mathacademy.dto.ResourceDto;
import com.mathacademy.dto.ReviewDto;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.ChapterSeries;
import com.mathacademy.entity.ChapterTip;
import com.mathacademy.entity.ContentReview;
import com.mathacademy.entity.Course;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.Resource;
import com.mathacademy.entity.Semester;
import com.mathacademy.enums.ResourceRole;

import java.util.List;

public final class ContentMapper {

    private ContentMapper() {
    }

    public static LessonContextDto context(Lesson l) {
        Course course = l.getCourse();
        Chapter chapter = course.getChapter();
        Semester semester = chapter.getSemester();
        return new LessonContextDto(l.getId(), l.getTitle(), l.getSummary(),
                course.getId(), course.getTitle(),
                chapter.getModule().getId(), chapter.getModule().getTitle(),
                chapter.getId(), chapter.getTitle(),
                semester.getId(), semester.getNumber(),
                semester.getCurriculum().getId(), semester.getCurriculum().getTitle());
    }

    /** Context of a chapter item (quiz, exercise, series, tip): no lesson nor course. */
    public static LessonContextDto context(Chapter chapter) {
        Semester semester = chapter.getSemester();
        return new LessonContextDto(null, null, null, null, null,
                chapter.getModule().getId(), chapter.getModule().getTitle(),
                chapter.getId(), chapter.getTitle(),
                semester.getId(), semester.getNumber(),
                semester.getCurriculum().getId(), semester.getCurriculum().getTitle());
    }

    public static LessonContentDto toDto(LessonContent c) {
        if (c == null) {
            return null;
        }
        return new LessonContentDto(c.getId(), c.getLesson().getId(), c.getVersion(), c.getBodyMarkdown(),
                c.getStatus(), c.getAuthor().getFullName(), c.getSubmittedAt(), c.getPublishedAt(),
                c.getReviewComment(), courseResources(c),
                c.summary().map(ContentMapper::toResourceDto).orElse(null),
                c.mindMap().map(ContentMapper::toResourceDto).orElse(null),
                c.getUpdatedAt());
    }

    /** The files of the course itself (the summary and the mind map are given apart). */
    public static List<ResourceDto> courseResources(LessonContent c) {
        return c.getResources().stream().filter(r -> r.getRole() == ResourceRole.COURSE)
                .map(ContentMapper::toResourceDto).toList();
    }

    public static ResourceDto toResourceDto(Resource r) {
        return new ResourceDto(r.getId(), r.getLessonContent().getId(), r.getTitle(), r.getType(), r.getRole(),
                r.getExternalUrl(), r.getOriginalFilename(), r.getContentType(), r.getSizeBytes(), r.getPosition(),
                r.getCreatedAt());
    }

    public static ChapterSeriesDto toDto(ChapterSeries s) {
        return new ChapterSeriesDto(s.getId(), s.getChapter().getId(), s.getPosition(), s.getTitle(), s.getDifficulty(),
                s.getStatementFilename(), s.getStatementSizeBytes(), s.getSolutionFilename(), s.getSolutionSizeBytes(),
                s.getSolutionVideoUrl(), s.getStatus(), s.getReviewComment(), s.getUpdatedAt());
    }

    public static ChapterTipDto toDto(ChapterTip t) {
        return new ChapterTipDto(t.getId(), t.getChapter().getId(), t.getPosition(), t.getTitle(), t.getBody(),
                t.getStatus(), t.getReviewComment(), t.getUpdatedAt());
    }

    public static ReviewDto toReviewDto(ContentReview r) {
        String kind;
        Long targetId;
        Integer version = null;
        if (r.getLessonContent() != null) {
            kind = "CONTENT";
            targetId = r.getLessonContent().getId();
            version = r.getLessonContent().getVersion();
        } else if (r.getExercise() != null) {
            kind = "EXERCISE";
            targetId = r.getExercise().getId();
        } else if (r.getExam() != null) {
            kind = "EXAM";
            targetId = r.getExam().getId();
        } else if (r.getSeries() != null) {
            kind = "SERIES";
            targetId = r.getSeries().getId();
        } else if (r.getTip() != null) {
            kind = "TIP";
            targetId = r.getTip().getId();
        } else {
            kind = "QUIZ";
            targetId = r.getQuiz().getId();
        }
        return new ReviewDto(r.getId(), kind, targetId, version, r.getReviewer().getFullName(), r.getDecision(),
                r.getComment(), r.isAutomatic(), r.getCreatedAt());
    }
}
