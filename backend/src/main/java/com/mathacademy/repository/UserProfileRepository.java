package com.mathacademy.repository;

import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.AccountStatus;
import com.mathacademy.enums.RoleRequestStatus;
import com.mathacademy.enums.UserRole;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.List;
import java.util.Optional;

public interface UserProfileRepository extends JpaRepository<UserProfile, Long>, JpaSpecificationExecutor<UserProfile> {

    Optional<UserProfile> findByKeycloakId(String keycloakId);

    long countByRole(UserRole role);

    List<UserProfile> findByRole(UserRole role);

    List<UserProfile> findByRoleAndStatusOrderByLastNameAsc(UserRole role, AccountStatus status);

    Page<UserProfile> findByRoleRequestStatus(RoleRequestStatus status, Pageable pageable);
}
