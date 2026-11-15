package com.mathacademy.controller;

import com.mathacademy.dto.MistakeDto;
import com.mathacademy.dto.StudentDashboardDto;
import com.mathacademy.service.DashboardService;
import com.mathacademy.service.ExerciseService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/student")
@RequiredArgsConstructor
public class StudentController {

    private final DashboardService dashboardService;
    private final ExerciseService exerciseService;

    @GetMapping("/dashboard")
    public StudentDashboardDto dashboard() {
        return dashboardService.student();
    }

    /** Error notebook: questions answered wrongly in the latest attempt at each exercise. */
    @GetMapping("/mistakes")
    public List<MistakeDto> mistakes() {
        return exerciseService.mistakes();
    }
}
