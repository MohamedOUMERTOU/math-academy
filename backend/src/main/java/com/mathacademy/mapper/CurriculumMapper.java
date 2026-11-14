package com.mathacademy.mapper;

import com.mathacademy.dto.CurriculumSummaryDto;
import com.mathacademy.entity.Category;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.Curriculum;

public final class CurriculumMapper {

    private static final int SHORT_DESCRIPTION_LENGTH = 160;

    private CurriculumMapper() {
    }

    public static CurriculumSummaryDto toSummary(Curriculum c) {
        int chapters = 0;
        int lessons = 0;
        for (Category category : c.getCategories()) {
            chapters += category.getChapters().size();
            for (Chapter chapter : category.getChapters()) {
                lessons += chapter.getLessons().size();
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
                c.getCategories().size(),
                chapters,
                lessons,
                c.getCreatedAt());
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
