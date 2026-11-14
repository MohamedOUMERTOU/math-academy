package com.mathacademy.service;

import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.AccountStatus;
import com.mathacademy.enums.UserRole;
import com.mathacademy.exception.ForbiddenException;
import com.mathacademy.security.AuthenticatedUser;
import com.mathacademy.security.Roles;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

/**
 * Entry point for "who is calling?". Returns the caller's profile (created on first use from the JWT)
 * and blocks suspended accounts. The returned entity is detached: re-load it before modifying it.
 */
@Service
@RequiredArgsConstructor
public class CurrentUserService {

    private final AuthenticatedUser authenticatedUser;
    private final UserProfileSyncService syncService;

    public UserProfile require() {
        Jwt jwt = authenticatedUser.requireJwt();
        UserRole tokenRole = primaryRole();
        UserProfile profile;
        try {
            profile = syncService.sync(jwt, tokenRole);
        } catch (DataIntegrityViolationException concurrentFirstLogin) {
            // Two first requests raced to create the profile: the other one won, read it.
            profile = syncService.sync(jwt, tokenRole);
        }
        if (profile.getStatus() == AccountStatus.SUSPENDED) {
            throw new ForbiddenException("Votre compte est suspendu. Veuillez contacter l'académie.");
        }
        return profile;
    }

    public boolean isAdmin() {
        return authenticatedUser.isAdmin();
    }

    /** Highest academy role carried by the token. */
    public UserRole primaryRole() {
        if (authenticatedUser.hasRole(Roles.ADMIN)) {
            return UserRole.ADMIN;
        }
        if (authenticatedUser.hasRole(Roles.TEACHER)) {
            return UserRole.TEACHER;
        }
        return UserRole.STUDENT;
    }
}
