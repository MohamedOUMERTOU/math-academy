package com.mathacademy.entity;

import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/**
 * Curriculum rows are never physically deleted (progress and history point to them).
 * Subclasses add {@code @SQLRestriction("deleted_at IS NULL")} so deleted rows disappear from queries.
 */
@Getter
@Setter
@MappedSuperclass
public abstract class SoftDeletable extends Auditable {

    @Column(name = "deleted_at")
    private Instant deletedAt;

    public boolean isDeleted() {
        return deletedAt != null;
    }

    public void markDeleted() {
        this.deletedAt = Instant.now();
    }
}
