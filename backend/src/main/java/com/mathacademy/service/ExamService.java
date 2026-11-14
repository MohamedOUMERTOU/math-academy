package com.mathacademy.service;

import com.mathacademy.dto.AccessUrlDto;
import com.mathacademy.dto.CurriculumRefDto;
import com.mathacademy.dto.ExamDto;
import com.mathacademy.dto.ExamRequest;
import com.mathacademy.dto.ExamSummaryDto;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Exam;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.ResourceType;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.ForbiddenException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.repository.CurriculumRepository;
import com.mathacademy.repository.ExamRepository;
import com.mathacademy.repository.TeacherAssignmentRepository;
import com.mathacademy.repository.UserProfileRepository;
import com.mathacademy.service.storage.SignedUrlService;
import com.mathacademy.service.storage.StorageService;
import com.mathacademy.service.storage.StoredObject;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

/**
 * Past national / regional exams of a curriculum (sujet PDF + corrigé PDF and/or video). Any teacher assigned to a
 * lesson of the curriculum may add them; they go through the publication workflow. The published list is public,
 * the files are for enrolled students (ACTIVE / COMPLETED), the curriculum's teachers and administrators.
 */
@Service
@RequiredArgsConstructor
public class ExamService {

    public enum Part { SUBJECT, SOLUTION, VIDEO }

    private final ExamRepository examRepository;
    private final CurriculumRepository curriculumRepository;
    private final TeacherAssignmentRepository assignmentRepository;
    private final UserProfileRepository userProfileRepository;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final StorageService storageService;
    private final StorageCleanup storageCleanup;
    private final SignedUrlService signedUrlService;
    private final PublicationWorkflow workflow;
    private final AuditService auditService;

    // ------------------------------------------------------------------ public

    @Transactional(readOnly = true)
    public List<ExamSummaryDto> published(Long curriculumId) {
        return examRepository.findByCurriculumIdAndStatusOrderByYearDescSessionAsc(curriculumId, ContentStatus.PUBLISHED)
                .stream().map(ExamService::toSummary).toList();
    }

    // ------------------------------------------------------------------ teacher

    /** Curricula in which the caller may add exams (all for administrators). */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<CurriculumRefDto> myCurricula() {
        UserProfile me = currentUserService.require();
        List<Curriculum> list = currentUserService.isAdmin()
                ? curriculumRepository.findAll()
                : assignmentRepository.findCurriculaOfTeacher(me.getId());
        return list.stream().map(c -> new CurriculumRefDto(c.getId(), c.getTitle(), c.getLevel(), c.getStream())).toList();
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<ExamDto> myExams() {
        if (currentUserService.isAdmin()) {
            return examRepository.findAllByOrderByYearDescSessionAsc().stream().map(ExamService::toDto).toList();
        }
        List<Long> ids = myCurricula().stream().map(CurriculumRefDto::id).toList();
        return ids.isEmpty() ? List.of()
                : examRepository.findByCurriculumIdInOrderByYearDescSessionAsc(ids).stream().map(ExamService::toDto).toList();
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto create(Long curriculumId, ExamRequest request) {
        UserProfile me = currentUserService.require();
        Curriculum curriculum = curriculumRepository.findById(curriculumId)
                .orElseThrow(() -> new NotFoundException("Curriculum", curriculumId));
        assertCanEdit(curriculum, me);
        Exam exam = new Exam();
        exam.setCurriculum(curriculum);
        exam.setAuthor(userProfileRepository.getReferenceById(me.getId()));
        apply(exam, request);
        examRepository.saveAndFlush(exam);
        return toDto(exam);
    }

    /** Updates the metadata. A published exam goes back to DRAFT and must be submitted again. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto update(Long id, ExamRequest request) {
        Exam exam = findEditable(id);
        apply(exam, request);
        exam.setStatus(ContentStatus.DRAFT);
        examRepository.saveAndFlush(exam);
        return toDto(exam);
    }

    /** Uploads (or replaces) the paper or its solution. PDF only ({@code part} SUBJECT or SOLUTION). */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto upload(Long id, Part part, MultipartFile file) {
        Exam exam = findEditable(id);
        FileValidation.validate(file, ResourceType.PDF);
        StoredObject stored = storageService.store("exams/" + exam.getCurriculum().getId(), file);
        String previous;
        if (part == Part.SUBJECT) {
            previous = exam.getSubjectKey();
            exam.setSubjectKey(stored.key());
            exam.setSubjectFilename(stored.originalFilename());
            exam.setSubjectSizeBytes(stored.sizeBytes());
        } else {
            previous = exam.getSolutionKey();
            exam.setSolutionKey(stored.key());
            exam.setSolutionFilename(stored.originalFilename());
            exam.setSolutionSizeBytes(stored.sizeBytes());
        }
        exam.setStatus(ContentStatus.DRAFT);
        try {
            examRepository.saveAndFlush(exam);
        } catch (RuntimeException e) {
            storageService.delete(stored.key());
            throw e;
        }
        storageCleanup.deleteAfterCommit(previous == null ? List.of() : List.of(previous));
        return toDto(exam);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto submit(Long id) {
        Exam exam = findEditable(id);
        if (exam.getSubjectKey() == null) {
            throw BusinessException.badRequest("Ajoutez le sujet (PDF) avant de soumettre l'examen");
        }
        workflow.submit(exam, currentUserService.require());
        return toDto(exam);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ExamDto withdraw(Long id) {
        Exam exam = findEditable(id);
        workflow.withdraw(exam);
        return toDto(exam);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public void delete(Long id) {
        Exam exam = findEditable(id);
        exam.markDeleted();
        auditService.record("EXAM_DELETED", "Exam", id, Map.of("title", exam.getTitle()));
    }

    // ------------------------------------------------------------------ admin review

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ExamDto get(Long id) {
        return toDto(find(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ExamDto approve(Long id) {
        Exam exam = find(id);
        workflow.approve(exam, currentUserService.require());
        return toDto(exam);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ExamDto reject(Long id, String comment) {
        Exam exam = find(id);
        workflow.reject(exam, currentUserService.require(), comment);
        return toDto(exam);
    }

    @Transactional(readOnly = true)
    public List<Exam> pending() {
        return examRepository.findByStatus(ContentStatus.PENDING, Pageable.unpaged()).getContent();
    }

    // ------------------------------------------------------------------ files

    /** Short-lived URL to the paper or its solution. Students need an ACTIVE / COMPLETED enrollment. */
    @Transactional(readOnly = true)
    public AccessUrlDto accessUrl(Long id, Part part) {
        UserProfile me = currentUserService.require();
        Exam exam = find(id);
        if (!canEdit(exam.getCurriculum(), me)) {
            if (exam.getStatus() != ContentStatus.PUBLISHED) {
                throw new NotFoundException("Exam", id);
            }
            accessPolicy.assertCanStudyCurriculum(exam.getCurriculum(), me);
        }
        if (part == Part.VIDEO) {
            if (exam.getSolutionVideoUrl() == null) {
                throw new NotFoundException("Exam solution", id);
            }
            return new AccessUrlDto(exam.getSolutionVideoUrl(), null, null, ResourceType.VIDEO);
        }
        String key = part == Part.SUBJECT ? exam.getSubjectKey() : exam.getSolutionKey();
        String name = part == Part.SUBJECT ? exam.getSubjectFilename() : exam.getSolutionFilename();
        if (key == null) {
            throw new NotFoundException(part == Part.SUBJECT ? "Exam subject" : "Exam solution", id);
        }
        SignedUrlService.SignedUrl signed = storageService.presignedUrl(key, name)
                .orElseGet(() -> signedUrlService.sign(key, name));
        return new AccessUrlDto(signed.url(), signed.expiresAt(), "application/pdf", ResourceType.PDF);
    }

    // ------------------------------------------------------------------ helpers

    private void apply(Exam exam, ExamRequest r) {
        exam.setKind(r.kind());
        exam.setYear(r.year());
        exam.setSession(r.session());
        exam.setCustomTitle(StringUtils.hasText(r.title()) ? r.title().trim() : null);
        exam.setSolutionVideoUrl(StringUtils.hasText(r.solutionVideoUrl()) ? r.solutionVideoUrl().trim() : null);
    }

    private boolean canEdit(Curriculum curriculum, UserProfile me) {
        return currentUserService.isAdmin() || assignmentRepository.teachesInCurriculum(me.getId(), curriculum.getId());
    }

    private void assertCanEdit(Curriculum curriculum, UserProfile me) {
        if (!canEdit(curriculum, me)) {
            throw new ForbiddenException("Vous ne pouvez gérer les examens que des programmes où vous enseignez");
        }
    }

    private Exam find(Long id) {
        Exam exam = examRepository.findById(id).orElseThrow(() -> new NotFoundException("Exam", id));
        if (exam.getCurriculum().isDeleted()) {
            throw new NotFoundException("Exam", id);
        }
        return exam;
    }

    private Exam findEditable(Long id) {
        Exam exam = find(id);
        assertCanEdit(exam.getCurriculum(), currentUserService.require());
        if (exam.getStatus() == ContentStatus.PENDING) {
            throw BusinessException.conflict("Cet examen est en cours de validation. Retirez-le pour le modifier.");
        }
        return exam;
    }

    private static ExamDto toDto(Exam e) {
        return new ExamDto(e.getId(), e.getCurriculum().getId(), e.getCurriculum().getTitle(), e.getKind(), e.getYear(),
                e.getSession(), e.getTitle(), e.getCustomTitle(), e.getSubjectFilename(), e.getSubjectSizeBytes(),
                e.getSolutionFilename(), e.getSolutionSizeBytes(), e.getSolutionVideoUrl(), e.getStatus(), e.getReviewComment(),
                e.getAuthor().getFullName(), e.getUpdatedAt());
    }

    private static ExamSummaryDto toSummary(Exam e) {
        return new ExamSummaryDto(e.getId(), e.getKind(), e.getYear(), e.getSession(), e.getTitle(), e.getSubjectKey() != null,
                e.getSolutionKey() != null, e.getSolutionVideoUrl() != null);
    }
}
