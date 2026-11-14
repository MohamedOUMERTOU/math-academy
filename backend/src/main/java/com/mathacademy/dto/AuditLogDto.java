package com.mathacademy.dto;

import java.time.Instant;
import java.util.Map;

public record AuditLogDto(
        Long id,
        Instant occurredAt,
        String actorName,
        String actorKeycloakId,
        String action,
        String entityType,
        Long entityId,
        Map<String, Object> details) {
}
