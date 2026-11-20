package com.mathacademy.mapper;

import com.mathacademy.dto.LessonContentDto;
import com.mathacademy.dto.LessonContextDto;
import com.mathacademy.dto.LessonTipDto;
import com.mathacademy.dto.ResourceDto;
import com.mathacademy.dto.ReviewDto;
import com.mathacademy.dto.SeriesDto;
import com.mathacademy.entity.Category;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.ContentReview;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.LessonSeries;
import com.mathacademy.entity.LessonTip;
import com.mathacademy.entity.Resource;

import java.util.List;
import java.util.Set;

public final class ContentMapper {

    private ContentMapper() {
    }

    public static LessonContextDto context(Lesson l) {
        Chapter chapter = l.getChapter();
        Category category = chapter.getCategory();
        return new LessonContextDto(l.getId(), l.getTitle(), l.getSummary(),
                chapter.getId(), chapter.getTitle(),
                category.getId(), category.getName(),
                category.getCurriculum().getId(), category.getCurriculum().getTitle());
    }

    public static LessonContentDto toDto(LessonContent c) {
        if (c == null) {
            return null;
        }
        return new LessonContentDto(c.getId(), c.getLesson().getId(), c.getVersion(), c.getBodyMarkdown(),
                c.getStatus(), c.getAuthor().getFullName(), c.getSubmittedAt(), c.getPublishedAt(),
                c.getReviewComment(), courseResources(c),
                c.getTips().stream().map(ContentMapper::toTipDto).toList(),
                c.getSeries().stream().map(ContentMapper::toSeriesDto).toList(),
                c.getUpdatedAt());
    }

    /** The files of the course itself: the PDF files of the series are listed with their series. */
    public static List<ResourceDto> courseResources(LessonContent c) {
        Set<Long> seriesFiles = c.seriesResourceIds();
        return c.getResources().stream().filter(r -> !seriesFiles.contains(r.getId())).map(ContentMapper::toResourceDto).toList();
    }

    public static SeriesDto toSeriesDto(LessonSeries s) {
        return new SeriesDto(s.getId(), s.getPosition(), s.getTitle(), s.getDifficulty(),
                s.getStatement() == null ? null : toResourceDto(s.getStatement()),
                s.getSolution() == null ? null : toResourceDto(s.getSolution()));
    }

    public static LessonTipDto toTipDto(LessonTip t) {
        return new LessonTipDto(t.getId(), t.getTargetType(), t.getTargetId(), t.getBody());
    }

    public static ResourceDto toResourceDto(Resource r) {
        return new ResourceDto(r.getId(), r.getLessonContent().getId(), r.getTitle(), r.getType(), r.getExternalUrl(),
                r.getOriginalFilename(), r.getContentType(), r.getSizeBytes(), r.getPosition(), r.getCreatedAt());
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
        } else {
            kind = "QUIZ";
            targetId = r.getQuiz().getId();
        }
        return new ReviewDto(r.getId(), kind, targetId, version, r.getReviewer().getFullName(), r.getDecision(),
                r.getComment(), r.isAutomatic(), r.getCreatedAt());
    }
}
