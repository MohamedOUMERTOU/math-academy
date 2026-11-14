package com.mathacademy.dto;

import com.mathacademy.enums.UserRole;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A signed-in user asks for TEACHER or ADMIN; an admin must approve it. */
public record RoleRequestRequest(@NotNull UserRole role, @Size(max = 1000) String message) {
}
