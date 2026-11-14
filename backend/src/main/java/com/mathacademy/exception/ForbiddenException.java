package com.mathacademy.exception;

import org.springframework.security.access.AccessDeniedException;

/** 403 — authenticated but not allowed (ownership / enrolment checks in services). */
public class ForbiddenException extends AccessDeniedException {

    public ForbiddenException(String message) {
        super(message);
    }
}
