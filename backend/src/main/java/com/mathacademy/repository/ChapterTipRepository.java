package com.mathacademy.repository;

import com.mathacademy.entity.ChapterTip;
import com.mathacademy.enums.ContentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface ChapterTipRepository extends JpaRepository<ChapterTip, Long> {

    List<ChapterTip> findByChapterIdOrderByPositionAscIdAsc(Long chapterId);

    List<ChapterTip> findByChapterIdIn(Collection<Long> chapterIds);

    List<ChapterTip> findByChapterIdAndStatusOrderByPositionAscIdAsc(Long chapterId, ContentStatus status);

    List<ChapterTip> findByChapterIdInAndStatus(Collection<Long> chapterIds, ContentStatus status);

    List<ChapterTip> findByStatusOrderBySubmittedAtAsc(ContentStatus status);

    long countByStatus(ContentStatus status);

    @Query("select coalesce(max(t.position), 0) from ChapterTip t where t.chapter.id = :chapterId")
    int maxPosition(@Param("chapterId") Long chapterId);
}
