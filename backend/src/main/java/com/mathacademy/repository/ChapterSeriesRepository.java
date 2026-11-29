package com.mathacademy.repository;

import com.mathacademy.entity.ChapterSeries;
import com.mathacademy.enums.ContentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface ChapterSeriesRepository extends JpaRepository<ChapterSeries, Long> {

    List<ChapterSeries> findByChapterIdOrderByPositionAscIdAsc(Long chapterId);

    List<ChapterSeries> findByChapterIdIn(Collection<Long> chapterIds);

    List<ChapterSeries> findByChapterIdAndStatusOrderByPositionAscIdAsc(Long chapterId, ContentStatus status);

    List<ChapterSeries> findByChapterIdInAndStatus(Collection<Long> chapterIds, ContentStatus status);

    List<ChapterSeries> findByStatusOrderBySubmittedAtAsc(ContentStatus status);

    long countByStatus(ContentStatus status);

    @Query("select coalesce(max(s.position), 0) from ChapterSeries s where s.chapter.id = :chapterId")
    int maxPosition(@Param("chapterId") Long chapterId);
}
