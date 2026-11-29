package com.mathacademy.dto;

import com.mathacademy.enums.QuestionType;

import java.math.BigDecimal;
import java.util.List;

/**
 * How the students did on one quiz or exercise, question by question. Per-question figures use each student's
 * FIRST finished attempt: later attempts benefit from seeing the corrections, so the first one shows what was
 * understood from the chapter.
 */
public record AssessmentStatsDto(
        String kind,
        Long id,
        String title,
        Long chapterId,
        String chapterTitle,
        /** Students with at least one finished attempt. */
        int students,
        /** Finished attempts, all students and tries together. */
        int attempts,
        /** Average score (%) of the first attempts. */
        Integer averageFirstPct,
        /** Students who passed at least once (quiz: its passing score; exercise: 50 %). */
        int passedStudents,
        int passPct,
        List<QuestionStats> questions) {

    public record QuestionStats(
            Long id,
            int position,
            QuestionType type,
            String prompt,
            BigDecimal points,
            /** First attempts that reached this question. */
            int answered,
            /** Of those, answers that earned full points. */
            int correct,
            Integer successPct,
            /** Average share of the points earned (%), useful for partially graded TEXT answers. */
            Integer averagePointsPct,
            /** TEXT answers still waiting for the teacher (not counted above). */
            int awaitingCorrection,
            /** Choice questions: how often each option was ticked. */
            List<OptionStats> options) {
    }

    public record OptionStats(Long id, String label, boolean correct, int chosen, Integer chosenPct) {
    }
}
