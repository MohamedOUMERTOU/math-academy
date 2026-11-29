package com.mathacademy.entity;

import com.mathacademy.enums.ResourceType;
import com.mathacademy.enums.ResourceRole;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * File or link attached to a content version. Files are kept in the storage backend (MinIO);
 * only {@link #storageKey} is saved in the database. Several versions may share one key.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "resource")
public class Resource extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "lesson_content_id", nullable = false)
    private LessonContent lessonContent;

    @Column(nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ResourceType type;

    @Column(name = "storage_key", length = 500)
    private String storageKey;

    @Column(name = "external_url", length = 1000)
    private String externalUrl;

    @Column(name = "original_filename", length = 255)
    private String originalFilename;

    @Column(name = "content_type", length = 150)
    private String contentType;

    @Column(name = "size_bytes")
    private Long sizeBytes;

    @Column(nullable = false)
    private Integer position = 1;

    /** Course file (default), the lesson summary, or its mind map. */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ResourceRole role = ResourceRole.COURSE;

    /** Same file or link, attached to another content version. */
    public Resource copyTo(LessonContent target) {
        Resource copy = new Resource();
        copy.setLessonContent(target);
        copy.setTitle(title);
        copy.setType(type);
        copy.setStorageKey(storageKey);
        copy.setExternalUrl(externalUrl);
        copy.setOriginalFilename(originalFilename);
        copy.setContentType(contentType);
        copy.setSizeBytes(sizeBytes);
        copy.setPosition(position);
        copy.setRole(role);
        return copy;
    }
}
