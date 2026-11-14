package com.mathacademy.service;

import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.UserRole;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

/**
 * Creates or refreshes the {@link UserProfile} of the token's user, in its own transaction so the
 * profile is committed even when the calling business transaction is read-only or rolls back.
 */
@Service
@RequiredArgsConstructor
public class UserProfileSyncService {

    private static final Duration LAST_LOGIN_GRANULARITY = Duration.ofMinutes(30);

    private final UserProfileRepository userProfileRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public UserProfile sync(Jwt jwt, UserRole tokenRole) {
        Instant now = Instant.now();
        UserProfile profile = userProfileRepository.findByKeycloakId(jwt.getSubject()).orElse(null);

        if (profile == null) {
            profile = new UserProfile();
            profile.setKeycloakId(jwt.getSubject());
            profile.setEmail(jwt.getClaimAsString("email"));
            profile.setFirstName(jwt.getClaimAsString("given_name"));
            profile.setLastName(jwt.getClaimAsString("family_name"));
            profile.setRole(tokenRole);
            profile.setLastLoginAt(now);
            return userProfileRepository.saveAndFlush(profile);
        }

        String email = jwt.getClaimAsString("email");
        if (email != null && !email.equals(profile.getEmail())) {
            profile.setEmail(email);
        }
        if (profile.getFirstName() == null) {
            profile.setFirstName(jwt.getClaimAsString("given_name"));
        }
        if (profile.getLastName() == null) {
            profile.setLastName(jwt.getClaimAsString("family_name"));
        }
        // Keycloak is the source of truth for roles. Only trust tokens issued after the last profile
        // change, so a token minted before an admin approval cannot revert the new role.
        Instant issuedAt = jwt.getIssuedAt();
        if (profile.getRole() != tokenRole
                && issuedAt != null && profile.getUpdatedAt() != null && issuedAt.isAfter(profile.getUpdatedAt())) {
            profile.setRole(tokenRole);
        }
        if (profile.getLastLoginAt() == null
                || profile.getLastLoginAt().isBefore(now.minus(LAST_LOGIN_GRANULARITY))) {
            profile.setLastLoginAt(now);
        }
        return profile;
    }
}
