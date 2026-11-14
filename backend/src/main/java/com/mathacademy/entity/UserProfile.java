package com.mathacademy.entity;

import com.mathacademy.enums.AccountStatus;
import com.mathacademy.enums.RoleRequestStatus;
import com.mathacademy.enums.UserRole;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Application-side profile of a Keycloak user. Identity and credentials stay in Keycloak;
 * {@link #keycloakId} is the JWT "sub" claim.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "user_profile")
public class UserProfile extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "keycloak_id", nullable = false, unique = true, length = 64)
    private String keycloakId;

    @Column(length = 255)
    private String email;

    @Column(name = "first_name", length = 100)
    private String firstName;

    @Column(name = "last_name", length = 100)
    private String lastName;

    @Column(length = 30)
    private String phone;

    @Column(columnDefinition = "text")
    private String bio;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserRole role = UserRole.STUDENT;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AccountStatus status = AccountStatus.ACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "requested_role", length = 20)
    private UserRole requestedRole;

    @Enumerated(EnumType.STRING)
    @Column(name = "role_request_status", nullable = false, length = 20)
    private RoleRequestStatus roleRequestStatus = RoleRequestStatus.NONE;

    @Column(name = "role_request_message", columnDefinition = "text")
    private String roleRequestMessage;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    public String getFullName() {
        String full = ((firstName == null ? "" : firstName) + " " + (lastName == null ? "" : lastName)).trim();
        return full.isEmpty() ? email : full;
    }
}
