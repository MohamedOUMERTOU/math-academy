package com.mathacademy.enums;

/** Publication workflow of teacher content. ARCHIVED = a published version replaced by a newer one. */
public enum ContentStatus {
    DRAFT, PENDING, PUBLISHED, REJECTED, ARCHIVED;

    /** Statuses of the single editable ("working") version of a lesson. */
    public boolean isWorking() {
        return this == DRAFT || this == PENDING || this == REJECTED;
    }
}
