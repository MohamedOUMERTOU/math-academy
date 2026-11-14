package com.mathacademy.mapper;

import com.mathacademy.dto.TeacherSummaryDto;
import com.mathacademy.dto.UserProfileDto;
import com.mathacademy.entity.UserProfile;

public final class UserMapper {

    private UserMapper() {
    }

    public static UserProfileDto toDto(UserProfile u) {
        return new UserProfileDto(u.getId(), u.getKeycloakId(), u.getEmail(), u.getFirstName(), u.getLastName(),
                u.getFullName(), u.getPhone(), u.getBio(), u.getRole(), u.getStatus(), u.getRequestedRole(),
                u.getRoleRequestStatus(), u.getRoleRequestMessage(), u.getLastLoginAt(), u.getCreatedAt());
    }

    public static TeacherSummaryDto toTeacherSummary(UserProfile u) {
        return u == null ? null : new TeacherSummaryDto(u.getId(), u.getFullName(), u.getBio());
    }
}
