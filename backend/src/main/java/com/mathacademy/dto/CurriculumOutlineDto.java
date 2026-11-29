package com.mathacademy.dto;

import java.util.List;

public record CurriculumOutlineDto(
        CurriculumSummaryDto curriculum,
        String description,
        List<SemesterNodeDto> semesters,
        long enrolledStudents,
        /** The programme's teacher (admins only). */
        TeacherSummaryDto teacher) {
}
