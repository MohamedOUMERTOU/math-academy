package com.mathacademy.controller;

import com.mathacademy.dto.StudentDashboardDto;
import com.mathacademy.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/student")
@RequiredArgsConstructor
public class StudentController {

    private final DashboardService dashboardService;

    @GetMapping("/dashboard")
    public StudentDashboardDto dashboard() {
        return dashboardService.student();
    }
}
