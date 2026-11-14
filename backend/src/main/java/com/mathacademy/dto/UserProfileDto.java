package com.mathacademy.dto;

import com.mathacademy.enums.AccountStatus;
import com.mathacademy.enums.RoleRequestStatus;
import com.mathacademy.enums.UserRole;

import java.time.Instant;

public record UserProfileDto(
        Long id,
        String keycloakId,
        String email,
        String firstName,
        String lastName,
        String fullName,
        String phone,
        String bio,
        UserRole role,
        AccountStatus status,
        UserRole requestedRole,
        RoleRequestStatus roleRequestStatus,
        String roleRequestMessage,
        Instant lastLoginAt,
        Instant createdAt) {
}
