package com.mathacademy.controller;

import com.mathacademy.dto.ChapterSeriesDto;
import com.mathacademy.dto.ChapterTipDto;
import com.mathacademy.dto.AdminStatsDto;
import com.mathacademy.dto.AuditLogDto;
import com.mathacademy.dto.ContactMessageDto;
import com.mathacademy.dto.EnrollmentDto;
import com.mathacademy.dto.EnrollmentStatusRequest;
import com.mathacademy.dto.ExamDto;
import com.mathacademy.dto.ExerciseDto;
import com.mathacademy.dto.LessonContentDto;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.dto.QuizDto;
import com.mathacademy.dto.RejectRequest;
import com.mathacademy.dto.ReviewQueueItemDto;
import com.mathacademy.dto.SettingDto;
import com.mathacademy.dto.SettingUpdateRequest;
import com.mathacademy.dto.UserProfileDto;
import com.mathacademy.dto.UserStatusRequest;
import com.mathacademy.enums.AccountStatus;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.enums.UserRole;
import com.mathacademy.service.AuditService;
import com.mathacademy.service.ContactService;
import com.mathacademy.service.DashboardService;
import com.mathacademy.service.EnrollmentService;
import com.mathacademy.service.ExamService;
import com.mathacademy.service.ExerciseService;
import com.mathacademy.service.LessonContentService;
import com.mathacademy.service.QuizService;
import com.mathacademy.service.SeriesService;
import com.mathacademy.service.TipService;
import com.mathacademy.service.SettingsService;
import com.mathacademy.service.UserProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Administration. URL rule requires ADMIN; services re-check with @PreAuthorize. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final DashboardService dashboardService;
    private final UserProfileService userProfileService;
    private final EnrollmentService enrollmentService;
    private final LessonContentService contentService;
    private final ExerciseService exerciseService;
    private final QuizService quizService;
    private final ExamService examService;
    private final SeriesService seriesService;
    private final TipService tipService;
    private final SettingsService settingsService;
    private final AuditService auditService;
    private final ContactService contactService;

    @GetMapping("/stats")
    public AdminStatsDto stats() {
        return dashboardService.admin();
    }

    // ---- users
    @GetMapping("/users")
    public PageResponse<UserProfileDto> users(@RequestParam(required = false) UserRole role,
                                              @RequestParam(required = false) AccountStatus status,
                                              @RequestParam(required = false) String q,
                                              @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
                                              Pageable pageable) {
        return userProfileService.search(role, status, q, pageable);
    }

    @PatchMapping("/users/{id}/status")
    public UserProfileDto changeUserStatus(@PathVariable Long id, @Valid @RequestBody UserStatusRequest request) {
        return userProfileService.changeStatus(id, request.status());
    }

    @GetMapping("/role-requests")
    public PageResponse<UserProfileDto> roleRequests(
            @PageableDefault(size = 20, sort = "updatedAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return userProfileService.pendingRoleRequests(pageable);
    }

    @PostMapping("/role-requests/{userId}/approve")
    public UserProfileDto approve(@PathVariable Long userId) {
        return userProfileService.approveRoleRequest(userId);
    }

    @PostMapping("/role-requests/{userId}/reject")
    public UserProfileDto reject(@PathVariable Long userId) {
        return userProfileService.rejectRoleRequest(userId);
    }

    // ---- content reviews
    @GetMapping("/reviews")
    public List<ReviewQueueItemDto> reviews() {
        return contentService.reviewQueue();
    }

    @GetMapping("/contents/{id}")
    public LessonContentDto content(@PathVariable Long id) {
        return contentService.get(id);
    }

    @PostMapping("/contents/{id}/approve")
    public LessonContentDto approveContent(@PathVariable Long id) {
        return contentService.approve(id);
    }

    @PostMapping("/contents/{id}/reject")
    public LessonContentDto rejectContent(@PathVariable Long id, @Valid @RequestBody RejectRequest request) {
        return contentService.reject(id, request.comment());
    }

    @GetMapping("/exercises/{id}")
    public ExerciseDto exercise(@PathVariable Long id) {
        return exerciseService.get(id);
    }

    @PostMapping("/exercises/{id}/approve")
    public ExerciseDto approveExercise(@PathVariable Long id) {
        return exerciseService.approve(id);
    }

    @PostMapping("/exercises/{id}/reject")
    public ExerciseDto rejectExercise(@PathVariable Long id, @Valid @RequestBody RejectRequest request) {
        return exerciseService.reject(id, request.comment());
    }

    @GetMapping("/exams/{id}")
    public ExamDto exam(@PathVariable Long id) {
        return examService.get(id);
    }

    @PostMapping("/exams/{id}/approve")
    public ExamDto approveExam(@PathVariable Long id) {
        return examService.approve(id);
    }

    @PostMapping("/exams/{id}/reject")
    public ExamDto rejectExam(@PathVariable Long id, @Valid @RequestBody RejectRequest request) {
        return examService.reject(id, request.comment());
    }

    @GetMapping("/quizzes/{id}")
    public QuizDto quiz(@PathVariable Long id) {
        return quizService.get(id);
    }

    @PostMapping("/quizzes/{id}/approve")
    public QuizDto approveQuiz(@PathVariable Long id) {
        return quizService.approve(id);
    }

    @PostMapping("/quizzes/{id}/reject")
    public QuizDto rejectQuiz(@PathVariable Long id, @Valid @RequestBody RejectRequest request) {
        return quizService.reject(id, request.comment());
    }

    @GetMapping("/series/{id}")
    public ChapterSeriesDto series(@PathVariable Long id) {
        return seriesService.get(id);
    }

    @PostMapping("/series/{id}/approve")
    public ChapterSeriesDto approveSeries(@PathVariable Long id) {
        return seriesService.approve(id);
    }

    @PostMapping("/series/{id}/reject")
    public ChapterSeriesDto rejectSeries(@PathVariable Long id, @Valid @RequestBody RejectRequest request) {
        return seriesService.reject(id, request.comment());
    }

    @GetMapping("/tips/{id}")
    public ChapterTipDto tip(@PathVariable Long id) {
        return tipService.get(id);
    }

    @PostMapping("/tips/{id}/approve")
    public ChapterTipDto approveTip(@PathVariable Long id) {
        return tipService.approve(id);
    }

    @PostMapping("/tips/{id}/reject")
    public ChapterTipDto rejectTip(@PathVariable Long id, @Valid @RequestBody RejectRequest request) {
        return tipService.reject(id, request.comment());
    }

    // ---- enrollments
    @GetMapping("/enrollments")
    public PageResponse<EnrollmentDto> enrollments(@RequestParam(required = false) EnrollmentStatus status,
                                                   @RequestParam(required = false) Long curriculumId,
                                                   @RequestParam(required = false) String q,
                                                   @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
                                                   Pageable pageable) {
        return enrollmentService.search(status, curriculumId, q, pageable);
    }

    @PatchMapping("/enrollments/{id}/status")
    public EnrollmentDto changeEnrollmentStatus(@PathVariable Long id, @Valid @RequestBody EnrollmentStatusRequest request) {
        return enrollmentService.changeStatus(id, request.status(), request.note());
    }

    // ---- settings and audit
    @GetMapping("/settings")
    public List<SettingDto> settings() {
        return settingsService.list();
    }

    @PutMapping("/settings/{key}")
    public SettingDto updateSetting(@PathVariable String key, @Valid @RequestBody SettingUpdateRequest request) {
        return settingsService.update(key, request.value());
    }

    @GetMapping("/audit")
    public PageResponse<AuditLogDto> audit(@RequestParam(required = false) String entityType,
                                           @RequestParam(required = false) Long entityId,
                                           @RequestParam(required = false) String action,
                                           @PageableDefault(size = 50, sort = "occurredAt", direction = Sort.Direction.DESC)
                                           Pageable pageable) {
        return auditService.search(entityType, entityId, action, pageable);
    }

    // ---- contact messages
    @GetMapping("/messages")
    public PageResponse<ContactMessageDto> messages(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return contactService.list(pageable);
    }

    @PostMapping("/messages/{id}/handled")
    public ContactMessageDto markHandled(@PathVariable Long id) {
        return contactService.markHandled(id);
    }
}
