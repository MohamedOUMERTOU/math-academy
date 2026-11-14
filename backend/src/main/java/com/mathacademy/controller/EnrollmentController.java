package com.mathacademy.controller;

import com.mathacademy.dto.EnrollmentDto;
import com.mathacademy.dto.EnrollmentRequest;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.service.EnrollmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** A student's own enrollments. The student is always the caller: no student id is accepted from the client. */
@RestController
@RequestMapping("/api/enrollments")
@RequiredArgsConstructor
public class EnrollmentController {

    private final EnrollmentService enrollmentService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EnrollmentDto request(@Valid @RequestBody EnrollmentRequest request) {
        return enrollmentService.request(request.curriculumId());
    }

    @GetMapping("/mine")
    public PageResponse<EnrollmentDto> mine(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return enrollmentService.mine(pageable);
    }

    @PostMapping("/{id}/cancel")
    public EnrollmentDto cancel(@PathVariable Long id) {
        return enrollmentService.cancel(id);
    }
}
