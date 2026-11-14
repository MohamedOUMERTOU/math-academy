package com.mathacademy.controller;

import com.mathacademy.dto.RoleRequestRequest;
import com.mathacademy.dto.UpdateProfileRequest;
import com.mathacademy.dto.UserProfileDto;
import com.mathacademy.service.UserProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** The signed-in user's own profile (any role). */
@RestController
@RequestMapping("/api/me")
@RequiredArgsConstructor
public class MeController {

    private final UserProfileService userProfileService;

    @GetMapping
    public UserProfileDto me() {
        return userProfileService.me();
    }

    @PutMapping
    public UserProfileDto update(@Valid @RequestBody UpdateProfileRequest request) {
        return userProfileService.updateMe(request);
    }

    @PostMapping("/role-request")
    public UserProfileDto requestRole(@Valid @RequestBody RoleRequestRequest request) {
        return userProfileService.requestRole(request);
    }
}
