package com.mathacademy.service;

import com.mathacademy.dto.PageResponse;
import com.mathacademy.dto.RoleRequestRequest;
import com.mathacademy.dto.TeacherPublicDto;
import com.mathacademy.dto.UpdateProfileRequest;
import com.mathacademy.dto.UserProfileDto;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.AccountStatus;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.enums.RoleRequestStatus;
import com.mathacademy.enums.UserRole;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.ExternalServiceException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.UserMapper;
import com.mathacademy.repository.TeacherAssignmentRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Profiles, role-upgrade requests (teacher/admin approval) and account status management. */
@Slf4j
@Service
@RequiredArgsConstructor
public class UserProfileService {

    private final UserProfileRepository userProfileRepository;
    private final TeacherAssignmentRepository assignmentRepository;
    private final com.mathacademy.repository.LessonRepository lessonRepository;
    private final CurrentUserService currentUserService;
    private final KeycloakAdminService keycloakAdminService;
    private final NotificationService notificationService;
    private final AuditService auditService;

    // ------------------------------------------------------------------ self-service

    @Transactional(readOnly = true)
    public UserProfileDto me() {
        return UserMapper.toDto(currentUserService.require());
    }

    @Transactional
    public UserProfileDto updateMe(UpdateProfileRequest request) {
        UserProfile profile = reload(currentUserService.require());
        profile.setFirstName(request.firstName().trim());
        profile.setLastName(request.lastName().trim());
        profile.setPhone(StringUtils.hasText(request.phone()) ? request.phone().trim() : null);
        profile.setBio(request.bio());
        userProfileRepository.saveAndFlush(profile);
        try {
            keycloakAdminService.updateNames(profile.getKeycloakId(), profile.getFirstName(), profile.getLastName());
        } catch (ExternalServiceException e) {
            log.warn("Profile saved but Keycloak names not updated: {}", e.getMessage());
        }
        return UserMapper.toDto(profile);
    }

    /** Asks for the TEACHER or ADMIN role. Never granted automatically. */
    @Transactional
    public UserProfileDto requestRole(RoleRequestRequest request) {
        UserProfile profile = reload(currentUserService.require());
        UserRole role = request.role();
        if (role == UserRole.STUDENT) {
            throw BusinessException.badRequest("Seuls les rôles TEACHER ou ADMIN peuvent être demandés");
        }
        if (profile.getRole() == role || profile.getRole() == UserRole.ADMIN) {
            throw BusinessException.badRequest("Vous avez déjà ce rôle");
        }
        if (profile.getRoleRequestStatus() == RoleRequestStatus.PENDING) {
            throw BusinessException.conflict("Vous avez déjà une demande en attente");
        }
        profile.setRequestedRole(role);
        profile.setRoleRequestStatus(RoleRequestStatus.PENDING);
        profile.setRoleRequestMessage(request.message());
        userProfileRepository.saveAndFlush(profile);
        notificationService.notifyAdmins(NotificationType.ACCOUNT, "Nouvelle demande de rôle " + role,
                profile.getFullName() + " (" + profile.getEmail() + ") demande le rôle " + role + ".",
                "/admin/users?tab=requests");
        return UserMapper.toDto(profile);
    }

    // ------------------------------------------------------------------ public

    @Transactional(readOnly = true)
    public List<TeacherPublicDto> publicTeachers() {
        return userProfileRepository.findByRoleAndStatusOrderByLastNameAsc(UserRole.TEACHER, AccountStatus.ACTIVE).stream()
                .map(t -> new TeacherPublicDto(t.getId(), t.getFullName(), t.getBio(),
                        lessonRepository.countTaughtBy(t.getId())))
                .toList();
    }

    // ------------------------------------------------------------------ admin

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public PageResponse<UserProfileDto> search(UserRole role, AccountStatus status, String query, Pageable pageable) {
        List<Specification<UserProfile>> parts = new ArrayList<>();
        if (role != null) {
            parts.add((root, q, cb) -> cb.equal(root.get("role"), role));
        }
        if (status != null) {
            parts.add((root, q, cb) -> cb.equal(root.get("status"), status));
        }
        if (StringUtils.hasText(query)) {
            String pattern = SearchPatterns.contains(query);
            parts.add((root, q, cb) -> cb.or(
                    cb.like(cb.lower(root.get("email")), pattern, '\\'),
                    cb.like(cb.lower(root.get("firstName")), pattern, '\\'),
                    cb.like(cb.lower(root.get("lastName")), pattern, '\\')));
        }
        return PageResponse.of(userProfileRepository.findAll(Specification.allOf(parts), pageable).map(UserMapper::toDto));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public PageResponse<UserProfileDto> pendingRoleRequests(Pageable pageable) {
        return PageResponse.of(userProfileRepository.findByRoleRequestStatus(RoleRequestStatus.PENDING, pageable)
                .map(UserMapper::toDto));
    }

    /** Grants the requested role in Keycloak, then mirrors it in the profile. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public UserProfileDto approveRoleRequest(Long userId) {
        UserProfile user = find(userId);
        if (user.getRoleRequestStatus() != RoleRequestStatus.PENDING || user.getRequestedRole() == null) {
            throw BusinessException.badRequest("Cet utilisateur n'a pas de demande de rôle en attente");
        }
        UserRole role = user.getRequestedRole();
        keycloakAdminService.assignRealmRole(user.getKeycloakId(), role.name());
        auditService.record("ROLE_GRANTED", "UserProfile", userId, Map.of("role", role.name()));
        user.setRole(role);
        user.setRoleRequestStatus(RoleRequestStatus.APPROVED);
        userProfileRepository.saveAndFlush(user);
        notificationService.notify(user, NotificationType.ACCOUNT, "Demande acceptée",
                "Vous êtes maintenant " + role + ". Déconnectez-vous puis reconnectez-vous pour accéder à votre nouvel espace.", "/");
        return UserMapper.toDto(user);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public UserProfileDto rejectRoleRequest(Long userId) {
        UserProfile user = find(userId);
        if (user.getRoleRequestStatus() != RoleRequestStatus.PENDING) {
            throw BusinessException.badRequest("Cet utilisateur n'a pas de demande de rôle en attente");
        }
        user.setRoleRequestStatus(RoleRequestStatus.REJECTED);
        userProfileRepository.saveAndFlush(user);
        notificationService.notify(user, NotificationType.ACCOUNT, "Demande refusée",
                "Votre demande pour le rôle " + user.getRequestedRole() + " a été refusée.", "/profile");
        return UserMapper.toDto(user);
    }

    /** Suspends or re-activates an account (also disables it in Keycloak, ending its sessions). */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public UserProfileDto changeStatus(Long userId, AccountStatus status) {
        UserProfile me = currentUserService.require();
        UserProfile user = find(userId);
        if (user.getId().equals(me.getId())) {
            throw BusinessException.badRequest("Vous ne pouvez pas modifier le statut de votre propre compte");
        }
        keycloakAdminService.setEnabled(user.getKeycloakId(), status == AccountStatus.ACTIVE);
        auditService.record("USER_STATUS_CHANGED", "UserProfile", userId,
                Map.of("from", user.getStatus().name(), "to", status.name()));
        user.setStatus(status);
        userProfileRepository.saveAndFlush(user);
        return UserMapper.toDto(user);
    }

    private UserProfile find(Long id) {
        return userProfileRepository.findById(id).orElseThrow(() -> new NotFoundException("User", id));
    }

    private UserProfile reload(UserProfile detached) {
        return find(detached.getId());
    }
}
