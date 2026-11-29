package com.mathacademy.repository;

import com.mathacademy.entity.LessonQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface LessonQuestionRepository extends JpaRepository<LessonQuestion, Long> {

    List<LessonQuestion> findByLessonIdOrderByCreatedAtDesc(Long lessonId);

    /** Latest questions on lessons of programmes currently assigned to the teacher (all lessons for null). */
    @Query("""
            select q from LessonQuestion q join q.lesson l
            where l.deletedAt is null
            and (:teacherId is null or exists (select 1 from TeacherAssignment t
                 where t.curriculum = l.course.chapter.semester.curriculum
                 and t.teacher.id = :teacherId and t.revokedAt is null))
            order by q.createdAt desc
            limit 200
            """)
    List<LessonQuestion> findForTeacher(@Param("teacherId") Long teacherId);
}
