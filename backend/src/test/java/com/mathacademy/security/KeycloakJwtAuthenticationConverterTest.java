package com.mathacademy.security;

import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class KeycloakJwtAuthenticationConverterTest {

    private final KeycloakJwtAuthenticationConverter converter = new KeycloakJwtAuthenticationConverter();

    private static Jwt jwt(Map<String, Object> claims) {
        Jwt.Builder builder = Jwt.withTokenValue("token").header("alg", "RS256").subject("user-123")
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(300));
        claims.forEach(builder::claim);
        return builder.build();
    }

    @Test
    void mapsAcademyRealmRolesToSpringAuthorities() {
        AbstractAuthenticationToken auth = converter.convert(jwt(Map.of(
                "realm_access", Map.of("roles", List.of("TEACHER", "offline_access", "default-roles-math-academy")))));

        assertThat(auth.getAuthorities()).extracting(GrantedAuthority::getAuthority).containsExactly("ROLE_TEACHER");
    }

    @Test
    void usesSubjectAsPrincipalName() {
        AbstractAuthenticationToken auth = converter.convert(jwt(Map.of(
                "realm_access", Map.of("roles", List.of("STUDENT")))));

        assertThat(auth.getName()).isEqualTo("user-123");
    }

    @Test
    void tokenWithoutRealmAccessHasNoAuthorities() {
        AbstractAuthenticationToken auth = converter.convert(jwt(Map.of("email", "x@y.z")));

        assertThat(auth.getAuthorities()).isEmpty();
    }

    @Test
    void lowercaseRolesAreNormalised() {
        AbstractAuthenticationToken auth = converter.convert(jwt(Map.of(
                "realm_access", Map.of("roles", List.of("admin", "student")))));

        assertThat(auth.getAuthorities()).extracting(GrantedAuthority::getAuthority)
                .containsExactlyInAnyOrder("ROLE_ADMIN", "ROLE_STUDENT");
    }
}
