package com.mathacademy.controller;

import com.mathacademy.dto.ContactMessageDto;
import com.mathacademy.dto.ContactRequest;
import com.mathacademy.dto.CurriculumOutlineDto;
import com.mathacademy.dto.CurriculumSummaryDto;
import com.mathacademy.dto.ExamSummaryDto;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.dto.PublicStatsDto;
import com.mathacademy.dto.TeacherPublicDto;
import com.mathacademy.enums.MathLevel;
import com.mathacademy.enums.Stream;
import com.mathacademy.service.ContactService;
import com.mathacademy.service.CurriculumService;
import com.mathacademy.service.DashboardService;
import com.mathacademy.service.ExamService;
import com.mathacademy.service.UserProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.List;

/** Anonymous endpoints: curriculum catalog and outlines (no lesson content), home page data, contact form. */
@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicController {

    private final CurriculumService curriculumService;
    private final ExamService examService;
    private final UserProfileService userProfileService;
    private final DashboardService dashboardService;
    private final ContactService contactService;

    @GetMapping("/curricula")
    public PageResponse<CurriculumSummaryDto> catalog(@RequestParam(required = false) String q,
                                                      @RequestParam(required = false) MathLevel level,
                                                      @RequestParam(required = false) Stream stream,
                                                      @PageableDefault(size = 12, sort = "createdAt", direction = Sort.Direction.DESC)
                                                      Pageable pageable) {
        return curriculumService.searchPublished(q, level, stream, pageable);
    }

    @GetMapping("/curricula/featured")
    public List<CurriculumSummaryDto> featured() {
        return curriculumService.featured();
    }

    @GetMapping("/curricula/{id}")
    public CurriculumOutlineDto curriculum(@PathVariable Long id) {
        return curriculumService.publicOutline(id);
    }

    @GetMapping("/curricula/{id}/exams")
    public List<ExamSummaryDto> exams(@PathVariable Long id) {
        return examService.published(id);
    }

    @GetMapping("/curricula/{id}/thumbnail")
    public ResponseEntity<Resource> thumbnail(@PathVariable Long id) {
        Resource image = curriculumService.loadThumbnail(id);
        MediaType type = MediaTypeFactory.getMediaType(image).orElse(MediaType.APPLICATION_OCTET_STREAM);
        return ResponseEntity.ok()
                .contentType(type)
                .cacheControl(CacheControl.maxAge(Duration.ofDays(7)).cachePublic())
                .body(image);
    }

    @GetMapping("/teachers")
    public List<TeacherPublicDto> teachers() {
        return userProfileService.publicTeachers();
    }

    @GetMapping("/stats")
    public PublicStatsDto stats() {
        return dashboardService.publicStats();
    }

    @PostMapping("/contact")
    @ResponseStatus(HttpStatus.CREATED)
    public ContactMessageDto contact(@Valid @RequestBody ContactRequest request) {
        return contactService.submit(request);
    }
}
