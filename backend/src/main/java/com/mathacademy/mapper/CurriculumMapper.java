package com.mathacademy.mapper;

import com.mathacademy.dto.CurriculumSummaryDto;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.Course;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Semester;

public final class CurriculumMapper {

    private static final int SHORT_DESCRIPTION_LENGTH = 160;

    private CurriculumMapper() {
    }

    public static CurriculumSummaryDto toSummary(Curriculum c) {
        return toSummary(c, null);
    }

    public static CurriculumSummaryDto toSummary(Curriculum c, com.mathacademy.dto.TeacherSummaryDto teacher) {
        int chapters = 0;
        int lessons = 0;
        for (Semester semester : c.getSemesters()) {
            chapters += semester.getChapters().size();
            for (Chapter chapter : semester.getChapters()) {
                for (Course course : chapter.getCourses()) {
                    lessons += course.getLessons().size();
                }
            }
        }
        return new CurriculumSummaryDto(
                c.getId(),
                c.getTitle(),
                c.getSlug(),
                shorten(c.getDescription()),
                c.getLevel(),
                c.getStream(),
                thumbnailUrl(c),
                c.getPrice(),
                c.isFree(),
                c.getStatus(),
                c.isFeatured(),
                c.isContentApprovalRequired(),
                c.isOpenEnrollment(),
                chapters,
                lessons,
                c.getCreatedAt(),
                teacher);
    }

    /** Public, cache-busted thumbnail URL (thumbnails are catalog images, not protected content). */
    public static String thumbnailUrl(Curriculum c) {
        if (c.getThumbnailKey() == null) {
            return null;
        }
        long version = c.getUpdatedAt() == null ? 0 : c.getUpdatedAt().toEpochMilli();
        return "/api/public/curricula/" + c.getId() + "/thumbnail?v=" + version;
    }

    private static String shorten(String text) {
        if (text == null || text.length() <= SHORT_DESCRIPTION_LENGTH) {
            return text;
        }
        return text.substring(0, SHORT_DESCRIPTION_LENGTH).stripTrailing() + "…";
    }
}
