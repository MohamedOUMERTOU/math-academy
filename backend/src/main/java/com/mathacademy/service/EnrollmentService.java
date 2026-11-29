package com.mathacademy.service;

import com.mathacademy.config.AcademyProperties;
import com.mathacademy.dto.EnrollmentDto;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Enrollment;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.ForbiddenException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.EnrollmentMapper;
import com.mathacademy.repository.EnrollmentRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Enrollment rules:
 * <ul>
 *   <li>students request a PUBLISHED curriculum; the request stays PENDING until an administrator approves it;</li>
 *   <li>one PENDING/ACTIVE/COMPLETED enrollment per student and curriculum;</li>
 *   <li>a student may cancel while PENDING, or while ACTIVE with progress below {@code academy.enrollment.cancel-max-progress};</li>
 *   <li>all available lessons completed → COMPLETED (see {@link ProgressService}).</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
public class EnrollmentService {

    private static final Set<EnrollmentStatus> BLOCKING =
            EnumSet.of(EnrollmentStatus.PENDING, EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED);

    /** Allowed administrator transitions. */
    private static final Map<EnrollmentStatus, Set<EnrollmentStatus>> TRANSITIONS = Map.of(
            EnrollmentStatus.PENDING, EnumSet.of(EnrollmentStatus.ACTIVE, EnrollmentStatus.REJECTED, EnrollmentStatus.CANCELLED),
            EnrollmentStatus.ACTIVE, EnumSet.of(EnrollmentStatus.CANCELLED, EnrollmentStatus.COMPLETED),
            EnrollmentStatus.REJECTED, EnumSet.of(EnrollmentStatus.ACTIVE),
            EnrollmentStatus.CANCELLED, EnumSet.of(EnrollmentStatus.ACTIVE),
            EnrollmentStatus.COMPLETED, EnumSet.of(EnrollmentStatus.ACTIVE));

    /** French status words, shared with the student dashboard activity feed. */
    static final Map<EnrollmentStatus, String> STATUS_LABELS = Map.of(
            EnrollmentStatus.PENDING, "en attente",
            EnrollmentStatus.ACTIVE, "validée",
            EnrollmentStatus.REJECTED, "refusée",
            EnrollmentStatus.CANCELLED, "annulée",
            EnrollmentStatus.COMPLETED, "terminée");

    private final EnrollmentRepository enrollmentRepository;
    private final UserProfileRepository userProfileRepository;
    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final ProgressService progressService;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final AcademyProperties properties;

    // ------------------------------------------------------------------ student

    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public EnrollmentDto request(Long curriculumId) {
        UserProfile me = currentUserService.require();
        Curriculum curriculum = curriculumService.findPublished(curriculumId);
        if (enrollmentRepository.existsByStudentIdAndCurriculumIdAndStatusIn(me.getId(), curriculumId, BLOCKING)) {
            throw BusinessException.conflict("Vous êtes déjà inscrit (ou en attente de validation) dans ce programme");
        }
        Enrollment e = new Enrollment();
        e.setStudent(me);
        e.setCurriculum(curriculum);
        if (curriculum.isOpenEnrollment()) {
            // open programme: no administrator in the loop
            e.setStatus(EnrollmentStatus.ACTIVE);
            e.setActivatedAt(java.time.Instant.now());
            enrollmentRepository.saveAndFlush(e);
            auditService.record("ENROLLMENT_OPENED", "Enrollment", e.getId(), Map.of("curriculumId", curriculumId));
            notificationService.notify(me, NotificationType.ENROLLMENT, "Inscription confirmée",
                    "Vous avez accès à « " + curriculum.getTitle() + " ». Bon travail !", "/student/curricula/" + curriculumId);
            return EnrollmentMapper.toDto(e, 0);
        }
        e.setStatus(EnrollmentStatus.PENDING);
        enrollmentRepository.saveAndFlush(e);

        notificationService.notify(me, NotificationType.ENROLLMENT, "Demande d'inscription envoyée",
                "Votre demande pour « " + curriculum.getTitle() + " » sera examinée par l'académie.", "/student/enrollments");
        notificationService.notifyAdmins(NotificationType.ENROLLMENT, "Nouvelle inscription à valider",
                me.getFullName() + " souhaite rejoindre « " + curriculum.getTitle() + " ».", "/admin/enrollments");
        return EnrollmentMapper.toDto(e, 0);
    }

    @PreAuthorize("hasRole('STUDENT')")
    @Transactional(readOnly = true)
    public PageResponse<EnrollmentDto> mine(Pageable pageable) {
        UserProfile me = currentUserService.require();
        return PageResponse.of(enrollmentRepository.findByStudentId(me.getId(), pageable).map(this::toDtoWithProgress));
    }

    @PreAuthorize("hasRole('STUDENT')")
    @Transactional
    public EnrollmentDto cancel(Long id) {
        UserProfile me = currentUserService.require();
        Enrollment e = find(id);
        if (!e.getStudent().getId().equals(me.getId())) {
            throw new ForbiddenException("Cette inscription ne vous appartient pas");
        }
        int progress = progressService.compute(me.getId(), e.getCurriculum().getId()).percent();
        int maxProgress = properties.enrollment().cancelMaxProgress();
        switch (e.getStatus()) {
            case PENDING -> { /* always allowed */ }
            case ACTIVE -> {
                if (progress >= maxProgress) {
                    throw BusinessException.badRequest(
                            "Une inscription ne peut être annulée qu'avant d'atteindre " + maxProgress + " % de progression");
                }
            }
            default -> throw BusinessException.badRequest("Une inscription au statut " + e.getStatus() + " ne peut pas être annulée");
        }
        e.setStatus(EnrollmentStatus.CANCELLED);
        e.setCancelledAt(Instant.now());
        return EnrollmentMapper.toDto(e, progress);
    }

    // ------------------------------------------------------------------ admin

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public PageResponse<EnrollmentDto> search(EnrollmentStatus status, Long curriculumId, String query, Pageable pageable) {
        List<Specification<Enrollment>> parts = new ArrayList<>();
        if (status != null) {
            parts.add((root, q, cb) -> cb.equal(root.get("status"), status));
        }
        if (curriculumId != null) {
            parts.add((root, q, cb) -> cb.equal(root.get("curriculum").get("id"), curriculumId));
        }
        if (StringUtils.hasText(query)) {
            String pattern = SearchPatterns.contains(query);
            parts.add((root, q, cb) -> cb.or(
                    cb.like(cb.lower(root.get("student").get("email")), pattern, '\\'),
                    cb.like(cb.lower(root.get("student").get("lastName")), pattern, '\\'),
                    cb.like(cb.lower(root.get("curriculum").get("title")), pattern, '\\')));
        }
        return PageResponse.of(enrollmentRepository.findAll(Specification.allOf(parts), pageable)
                .map(this::toDtoWithProgress));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public EnrollmentDto changeStatus(Long id, EnrollmentStatus target, String note) {
        UserProfile admin = currentUserService.require();
        Enrollment e = find(id);
        EnrollmentStatus previous = e.getStatus();
        if (previous == target) {
            return toDtoWithProgress(e);
        }
        if (!TRANSITIONS.getOrDefault(previous, Set.of()).contains(target)) {
            throw BusinessException.badRequest("Impossible de passer une inscription de " + previous + " à " + target);
        }
        if (target == EnrollmentStatus.ACTIVE && previous != EnrollmentStatus.PENDING && previous != EnrollmentStatus.COMPLETED
                && enrollmentRepository.existsByStudentIdAndCurriculumIdAndStatusIn(
                e.getStudent().getId(), e.getCurriculum().getId(), BLOCKING)) {
            throw BusinessException.conflict("L'élève a déjà une autre inscription ouverte dans ce programme");
        }
        Instant now = Instant.now();
        e.setStatus(target);
        e.setDecidedBy(userProfileRepository.getReferenceById(admin.getId()));
        e.setDecidedAt(now);
        e.setDecisionNote(StringUtils.hasText(note) ? note.trim() : null);
        switch (target) {
            case ACTIVE -> {
                e.setActivatedAt(now);
                e.setCancelledAt(null);
                e.setCompletedAt(null);
            }
            case CANCELLED -> e.setCancelledAt(now);
            case COMPLETED -> e.setCompletedAt(now);
            default -> { }
        }
        enrollmentRepository.saveAndFlush(e);

        Map<String, Object> details = new HashMap<>();
        details.put("studentId", e.getStudent().getId());
        details.put("curriculumId", e.getCurriculum().getId());
        details.put("from", previous.name());
        details.put("to", target.name());
        auditService.record("ENROLLMENT_" + target.name(), "Enrollment", id, details);

        String label = STATUS_LABELS.get(target);
        String message = "Votre inscription à « " + e.getCurriculum().getTitle() + " » est maintenant " + label + "."
                + (e.getDecisionNote() == null ? "" : " " + e.getDecisionNote());
        notificationService.notify(e.getStudent(), NotificationType.ENROLLMENT, "Inscription " + label, message,
                target == EnrollmentStatus.ACTIVE ? "/student/curricula/" + e.getCurriculum().getId() : "/student/enrollments");
        return toDtoWithProgress(e);
    }

    EnrollmentDto toDtoWithProgress(Enrollment e) {
        int percent = e.getStatus() == EnrollmentStatus.PENDING ? 0
                : progressService.compute(e.getStudent().getId(), e.getCurriculum().getId()).percent();
        return EnrollmentMapper.toDto(e, percent);
    }

    private Enrollment find(Long id) {
        return enrollmentRepository.findById(id).orElseThrow(() -> new NotFoundException("Enrollment", id));
    }
}
