package com.mathacademy.controller;

import com.mathacademy.dto.AccessUrlDto;
import com.mathacademy.service.ResourceService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Short-lived download / streaming URL for a lesson resource (teacher, admin or enrolled student). */
@RestController
@RequestMapping("/api/resources")
@RequiredArgsConstructor
public class ResourceController {

    private final ResourceService resourceService;

    @GetMapping("/{id}/access-url")
    public AccessUrlDto accessUrl(@PathVariable Long id) {
        return resourceService.accessUrl(id);
    }
}
