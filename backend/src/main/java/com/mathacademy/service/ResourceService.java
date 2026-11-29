package com.mathacademy.service;

import com.mathacademy.dto.AccessUrlDto;
import com.mathacademy.dto.ResourceDto;
import com.mathacademy.dto.ResourceLinkRequest;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.Resource;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ResourceRole;
import com.mathacademy.enums.ResourceType;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.ContentMapper;
import com.mathacademy.repository.ResourceRepository;
import com.mathacademy.service.storage.SignedUrlService;
import com.mathacademy.service.storage.StorageService;
import com.mathacademy.service.storage.StoredObject;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Lesson files (PDF, video, images, documents) and external links. They are always added to or removed from
 * the lesson's working version; the published version changes only when that version is published.
 */
@Service
@RequiredArgsConstructor
public class ResourceService {

    private final ResourceRepository resourceRepository;
    private final CurriculumService curriculumService;
    private final LessonContentService contentService;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final StorageService storageService;
    private final StorageCleanup storageCleanup;
    private final SignedUrlService signedUrlService;

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ResourceDto upload(Long lessonId, String title, ResourceType requestedType, MultipartFile file) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);

        ResourceType type = requestedType != null ? requestedType : FileValidation.detectType(file);
        FileValidation.validate(file, type);
        LessonContent working = contentService.editableWorkingVersion(lesson, me);
        StoredObject stored = storageService.store("lessons/" + lessonId, file);

        Resource resource = new Resource();
        resource.setLessonContent(working);
        resource.setTitle(StringUtils.hasText(title) ? title.trim() : stored.originalFilename());
        resource.setType(type);
        resource.setStorageKey(stored.key());
        resource.setOriginalFilename(stored.originalFilename());
        resource.setContentType(stored.contentType());
        resource.setSizeBytes(stored.sizeBytes());
        resource.setPosition((int) working.getResources().stream().filter(r -> r.getRole() == ResourceRole.COURSE).count() + 1);
        try {
            working.getResources().add(resource);
            return ContentMapper.toResourceDto(resourceRepository.saveAndFlush(resource));
        } catch (RuntimeException e) {
            storageService.delete(stored.key()); // do not leave an orphan file
            throw e;
        }
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ResourceDto addLink(Long lessonId, ResourceLinkRequest request) {
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);
        ResourceType type = request.type() == null ? ResourceType.LINK : request.type();
        if (type != ResourceType.LINK && type != ResourceType.VIDEO) {
            throw BusinessException.badRequest("Une ressource externe doit être un lien ou une vidéo");
        }
        LessonContent working = contentService.editableWorkingVersion(lesson, me);
        Resource resource = new Resource();
        resource.setLessonContent(working);
        resource.setTitle(request.title().trim());
        resource.setType(type);
        resource.setExternalUrl(request.url().trim());
        resource.setPosition(working.getResources().size() + 1);
        working.getResources().add(resource);
        return ContentMapper.toResourceDto(resourceRepository.saveAndFlush(resource));
    }

    /** Removes a resource from the working version. The file is deleted once no version references it. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public void delete(Long id) {
        UserProfile me = currentUserService.require();
        Resource resource = findResource(id);
        LessonContent content = resource.getLessonContent();
        accessPolicy.assertCanEditLesson(content.getLesson(), me);
        if (!content.isEditable()) {
            throw BusinessException.conflict(content.getStatus() == ContentStatus.PENDING
                    ? "Cette version est en cours de validation. Retirez-la pour la modifier."
                    : "Seules les ressources du brouillon peuvent être supprimées. Modifiez la leçon pour créer un brouillon.");
        }
        content.setStatus(ContentStatus.DRAFT);
        String key = resource.getStorageKey();
        content.getResources().remove(resource);
        resourceRepository.delete(resource);
        resourceRepository.flush();
        if (key != null && resourceRepository.countByStorageKey(key) == 0) {
            storageCleanup.deleteAfterCommit(List.of(key));
        }
    }

    /**
     * Short-lived URL: admins and the programme's teacher for any version; students only for the published
     * version of a lesson they may study.
     */
    @Transactional(readOnly = true)
    public AccessUrlDto accessUrl(Long id) {
        UserProfile me = currentUserService.require();
        Resource resource = findResource(id);
        LessonContent content = resource.getLessonContent();
        Lesson lesson = content.getLesson();
        if (!accessPolicy.canEditLesson(lesson, me)) {
            if (content.getStatus() != ContentStatus.PUBLISHED) {
                throw new NotFoundException("Resource", id);
            }
            accessPolicy.assertCanStudyLesson(lesson, me);
        }
        if (resource.getStorageKey() == null) {
            return new AccessUrlDto(resource.getExternalUrl(), null, null, resource.getType());
        }
        String key = resource.getStorageKey();
        String name = resource.getOriginalFilename();
        SignedUrlService.SignedUrl signed = storageService.presignedUrl(key, name)
                .orElseGet(() -> signedUrlService.sign(key, name));
        return new AccessUrlDto(signed.url(), signed.expiresAt(), resource.getContentType(), resource.getType());
    }

    /**
     * Sets the summary or the mind map of the lesson (an image or a PDF), in the working version. The previous
     * file of that role, if any, is replaced.
     */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ResourceDto setLessonFile(Long lessonId, ResourceRole role, MultipartFile file) {
        if (role == ResourceRole.COURSE) {
            throw BusinessException.badRequest("Utilisez l'ajout de fichier du cours");
        }
        UserProfile me = currentUserService.require();
        Lesson lesson = curriculumService.findLesson(lessonId);
        accessPolicy.assertCanEditLesson(lesson, me);
        if (file == null || file.isEmpty()) {
            throw BusinessException.badRequest("Choisissez une image ou un fichier PDF");
        }
        ResourceType type = FileValidation.detectType(file);
        if (type != ResourceType.PDF && type != ResourceType.IMAGE) {
            throw BusinessException.badRequest(role == ResourceRole.SUMMARY
                    ? "Le résumé doit être une image ou un fichier PDF"
                    : "La carte mentale doit être une image ou un fichier PDF");
        }
        FileValidation.validate(file, type);
        LessonContent working = contentService.editableWorkingVersion(lesson, me);
        Resource previous = working.getResources().stream().filter(r -> r.getRole() == role).findFirst().orElse(null);
        StoredObject stored = storageService.store("lessons/" + lessonId, file);

        Resource resource = new Resource();
        resource.setLessonContent(working);
        resource.setRole(role);
        resource.setTitle(role == ResourceRole.SUMMARY ? "Résumé" : "Carte mentale");
        resource.setType(type);
        resource.setStorageKey(stored.key());
        resource.setOriginalFilename(stored.originalFilename());
        resource.setContentType(stored.contentType());
        resource.setSizeBytes(stored.sizeBytes());
        resource.setPosition(1);
        try {
            if (previous != null) {
                removeFromVersion(working, previous);
            }
            working.getResources().add(resource);
            return ContentMapper.toResourceDto(resourceRepository.saveAndFlush(resource));
        } catch (RuntimeException e) {
            storageService.delete(stored.key()); // do not leave an orphan file
            throw e;
        }
    }

    /** Removes a resource of an editable version; its file is deleted once no version references it. */
    void removeFromVersion(LessonContent content, Resource resource) {
        String key = resource.getStorageKey();
        content.getResources().remove(resource);
        resourceRepository.delete(resource);
        resourceRepository.flush();
        if (key != null && resourceRepository.countByStorageKey(key) == 0) {
            storageCleanup.deleteAfterCommit(List.of(key));
        }
    }

    private Resource findResource(Long id) {
        Resource r = resourceRepository.findById(id).orElseThrow(() -> new NotFoundException("Resource", id));
        if (r.getLessonContent().getLesson().isDeleted()) {
            throw new NotFoundException("Resource", id);
        }
        return r;
    }
}
