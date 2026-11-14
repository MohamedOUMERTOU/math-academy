package com.mathacademy.service;

import com.mathacademy.config.AcademyProperties;
import com.mathacademy.exception.ExternalServiceException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Minimal client for the Keycloak Admin REST API, authenticated with the
 * {@code math-academy-backend} service account (client credentials grant).
 * Used to grant approved roles and to enable/disable accounts. Passwords are never handled here.
 */
@Slf4j
@Service
public class KeycloakAdminService {

    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE = new ParameterizedTypeReference<>() {
    };

    private final RestClient restClient;
    private final AcademyProperties.Keycloak config;

    private String accessToken;
    private Instant accessTokenExpiry = Instant.EPOCH;

    public KeycloakAdminService(AcademyProperties properties, RestClient.Builder restClientBuilder) {
        this.config = properties.keycloak();
        this.restClient = restClientBuilder.baseUrl(config.serverUrl()).build();
    }

    /** Adds a realm role (e.g. TEACHER) to a user. */
    public void assignRealmRole(String userId, String roleName) {
        call("assign role " + roleName, () -> {
            Map<String, Object> role = restClient.get()
                    .uri("/admin/realms/{realm}/roles/{role}", config.realm(), roleName)
                    .header(HttpHeaders.AUTHORIZATION, bearer())
                    .retrieve()
                    .body(MAP_TYPE);
            restClient.post()
                    .uri("/admin/realms/{realm}/users/{id}/role-mappings/realm", config.realm(), userId)
                    .header(HttpHeaders.AUTHORIZATION, bearer())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(List.of(role))
                    .retrieve()
                    .toBodilessEntity();
        });
    }

    /** Removes a realm role from a user. */
    public void removeRealmRole(String userId, String roleName) {
        call("remove role " + roleName, () -> {
            Map<String, Object> role = restClient.get()
                    .uri("/admin/realms/{realm}/roles/{role}", config.realm(), roleName)
                    .header(HttpHeaders.AUTHORIZATION, bearer())
                    .retrieve()
                    .body(MAP_TYPE);
            restClient.method(HttpMethod.DELETE)
                    .uri("/admin/realms/{realm}/users/{id}/role-mappings/realm", config.realm(), userId)
                    .header(HttpHeaders.AUTHORIZATION, bearer())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(List.of(role))
                    .retrieve()
                    .toBodilessEntity();
        });
    }

    /** Enables or disables the Keycloak account; disabling also ends the user's sessions. */
    public void setEnabled(String userId, boolean enabled) {
        call(enabled ? "enable user" : "disable user", () -> {
            updateUser(userId, Map.of("enabled", enabled));
            if (!enabled) {
                restClient.post()
                        .uri("/admin/realms/{realm}/users/{id}/logout", config.realm(), userId)
                        .header(HttpHeaders.AUTHORIZATION, bearer())
                        .retrieve()
                        .toBodilessEntity();
            }
        });
    }

    /** Keeps first/last name in Keycloak aligned with the profile edited in the app. */
    public void updateNames(String userId, String firstName, String lastName) {
        Map<String, Object> body = new HashMap<>();
        body.put("firstName", firstName);
        body.put("lastName", lastName);
        call("update user names", () -> updateUser(userId, body));
    }

    private void updateUser(String userId, Map<String, Object> partial) {
        restClient.put()
                .uri("/admin/realms/{realm}/users/{id}", config.realm(), userId)
                .header(HttpHeaders.AUTHORIZATION, bearer())
                .contentType(MediaType.APPLICATION_JSON)
                .body(partial)
                .retrieve()
                .toBodilessEntity();
    }

    private synchronized String bearer() {
        if (accessToken == null || Instant.now().isAfter(accessTokenExpiry)) {
            MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
            form.add("grant_type", "client_credentials");
            form.add("client_id", config.clientId());
            form.add("client_secret", config.clientSecret());
            Map<String, Object> response = restClient.post()
                    .uri("/realms/{realm}/protocol/openid-connect/token", config.realm())
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form)
                    .retrieve()
                    .body(MAP_TYPE);
            if (response == null || response.get("access_token") == null) {
                throw new ExternalServiceException("Keycloak returned no access token", null);
            }
            accessToken = (String) response.get("access_token");
            long expiresIn = response.get("expires_in") instanceof Number n ? n.longValue() : 60;
            accessTokenExpiry = Instant.now().plusSeconds(Math.max(10, expiresIn - 30));
        }
        return "Bearer " + accessToken;
    }

    private void call(String action, Runnable runnable) {
        try {
            runnable.run();
            log.info("Keycloak admin: {} done", action);
        } catch (RestClientException e) {
            throw new ExternalServiceException("Keycloak could not " + action, e);
        }
    }
}
