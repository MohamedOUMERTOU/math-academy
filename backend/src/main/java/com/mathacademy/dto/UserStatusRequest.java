package com.mathacademy.dto;

import com.mathacademy.enums.AccountStatus;
import jakarta.validation.constraints.NotNull;

public record UserStatusRequest(@NotNull AccountStatus status) {
}
