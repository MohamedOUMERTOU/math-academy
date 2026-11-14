package com.mathacademy.service;

import com.mathacademy.dto.AuditLogDto;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.entity.AuditLog;
import com.mathacademy.repository.AuditLogRepository;
import com.mathacademy.repository.UserProfileRepository;
import com.mathacademy.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Append-only audit trail of administrative and content changes. {@link #record} joins the caller's
 * transaction, so an entry exists only if the change itself was committed.
 */
@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditLogRepository auditLogRepository;
    private final UserProfileRepository userProfileRepository;
    private final AuthenticatedUser authenticatedUser;

    @Transactional
    public void record(String action, String entityType, Long entityId, Map<String, ?> details) {
        String sub = authenticatedUser.jwt().map(j -> j.getSubject()).orElse("system");
        AuditLog log = new AuditLog();
        log.setOccurredAt(Instant.now());
        log.setActorKeycloakId(sub);
        log.setActor(userProfileRepository.findByKeycloakId(sub).orElse(null));
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(entityId);
        log.setDetails(details == null || details.isEmpty() ? null : new LinkedHashMap<>(details));
        auditLogRepository.save(log);
    }

    @Transactional
    public void record(String action, String entityType, Long entityId) {
        record(action, entityType, entityId, null);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public PageResponse<AuditLogDto> search(String entityType, Long entityId, String action, Pageable pageable) {
        List<Specification<AuditLog>> parts = new ArrayList<>();
        if (StringUtils.hasText(entityType)) {
            parts.add((root, q, cb) -> cb.equal(root.get("entityType"), entityType.trim()));
        }
        if (entityId != null) {
            parts.add((root, q, cb) -> cb.equal(root.get("entityId"), entityId));
        }
        if (StringUtils.hasText(action)) {
            parts.add((root, q, cb) -> cb.like(cb.lower(root.get("action")), SearchPatterns.contains(action), '\\'));
        }
        return PageResponse.of(auditLogRepository.findAll(Specification.allOf(parts), pageable).map(a ->
                new AuditLogDto(a.getId(), a.getOccurredAt(), a.getActor() == null ? null : a.getActor().getFullName(),
                        a.getActorKeycloakId(), a.getAction(), a.getEntityType(), a.getEntityId(), a.getDetails())));
    }
}
