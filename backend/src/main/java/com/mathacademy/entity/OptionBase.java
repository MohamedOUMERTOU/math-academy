package com.mathacademy.entity;

import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;
import lombok.Getter;
import lombok.Setter;

/** Choice of a MULTIPLE_CHOICE or TRUE_FALSE question. */
@Getter
@Setter
@MappedSuperclass
public abstract class OptionBase extends Auditable {

    @Column(nullable = false, columnDefinition = "text")
    private String label;

    @Column(nullable = false)
    private boolean correct;

    @Column(nullable = false)
    private Integer position;

    public abstract Long getId();
}
