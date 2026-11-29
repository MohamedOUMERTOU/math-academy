package com.mathacademy.dto;

/** The programme's two rules; a null value keeps the current one. */
public record CurriculumOptionsRequest(Boolean contentApprovalRequired, Boolean openEnrollment) {
}
