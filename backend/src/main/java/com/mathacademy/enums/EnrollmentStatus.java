package com.mathacademy.enums;

public enum EnrollmentStatus {
    PENDING, ACTIVE, REJECTED, CANCELLED, COMPLETED;

    /** Statuses that give access to lesson content. */
    public boolean grantsAccess() {
        return this == ACTIVE || this == COMPLETED;
    }
}
