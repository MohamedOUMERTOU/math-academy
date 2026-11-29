package com.mathacademy.controller;

import com.mathacademy.dto.ActiveRequest;
import com.mathacademy.dto.AssignmentDto;
import com.mathacademy.dto.AssignmentRequest;
import com.mathacademy.dto.ChapterNodeDto;
import com.mathacademy.dto.ChapterRequest;
import com.mathacademy.dto.ModuleNodeDto;
import com.mathacademy.dto.ModuleRequest;
import com.mathacademy.dto.CourseNodeDto;
import com.mathacademy.dto.CourseRequest;
import com.mathacademy.dto.CurriculumOutlineDto;
import com.mathacademy.dto.CurriculumRequest;
import com.mathacademy.dto.CurriculumStatusRequest;
import com.mathacademy.dto.CurriculumSummaryDto;
import com.mathacademy.dto.LessonNodeDto;
import com.mathacademy.dto.LessonRequest;
import com.mathacademy.dto.OrderRequest;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.enums.CurriculumStatus;
import com.mathacademy.service.AssignmentService;
import com.mathacademy.service.CurriculumService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * Official curriculum structure and teacher assignments. ADMIN only (URL rule + @PreAuthorize in services):
 * teachers can never create, move, reorder or delete curriculum elements.
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminCurriculumController {

    private final CurriculumService curriculumService;
    private final AssignmentService assignmentService;

    // ---- curricula
    @GetMapping("/curricula")
    public PageResponse<CurriculumSummaryDto> curricula(@RequestParam(required = false) String q,
                                                        @RequestParam(required = false) CurriculumStatus status,
                                                        @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC)
                                                        Pageable pageable) {
        return curriculumService.search(q, status, pageable);
    }

    @PostMapping("/curricula")
    @ResponseStatus(HttpStatus.CREATED)
    public CurriculumSummaryDto createCurriculum(@Valid @RequestBody CurriculumRequest request) {
        return curriculumService.createCurriculum(request);
    }

    @GetMapping("/curricula/{id}")
    public CurriculumOutlineDto curriculumTree(@PathVariable Long id) {
        return curriculumService.adminTree(id);
    }

    @PutMapping("/curricula/{id}")
    public CurriculumSummaryDto updateCurriculum(@PathVariable Long id, @Valid @RequestBody CurriculumRequest request) {
        return curriculumService.updateCurriculum(id, request);
    }

    @PatchMapping("/curricula/{id}/options")
    public CurriculumSummaryDto changeCurriculumOptions(@PathVariable Long id, @RequestBody com.mathacademy.dto.CurriculumOptionsRequest request) {
        return curriculumService.updateOptions(id, request);
    }

    @PatchMapping("/curricula/{id}/status")
    public CurriculumSummaryDto changeCurriculumStatus(@PathVariable Long id, @Valid @RequestBody CurriculumStatusRequest request) {
        return curriculumService.changeStatus(id, request.status());
    }

    @DeleteMapping("/curricula/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCurriculum(@PathVariable Long id) {
        curriculumService.deleteCurriculum(id);
    }

    @PostMapping(value = "/curricula/{id}/thumbnail", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CurriculumSummaryDto uploadThumbnail(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return curriculumService.uploadThumbnail(id, file);
    }

    // ---- modules (in one of the two semesters)
    @PostMapping("/semesters/{semesterId}/modules")
    @ResponseStatus(HttpStatus.CREATED)
    public ModuleNodeDto addModule(@PathVariable Long semesterId, @Valid @RequestBody ModuleRequest request) {
        return curriculumService.addModule(semesterId, request);
    }

    @PutMapping("/semesters/{semesterId}/modules/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorderModules(@PathVariable Long semesterId, @Valid @RequestBody OrderRequest request) {
        curriculumService.reorderModules(semesterId, request.ids());
    }

    @PutMapping("/modules/{id}")
    public ModuleNodeDto updateModule(@PathVariable Long id, @Valid @RequestBody ModuleRequest request) {
        return curriculumService.updateModule(id, request);
    }

    @PatchMapping("/modules/{id}/active")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setModuleActive(@PathVariable Long id, @Valid @RequestBody ActiveRequest request) {
        curriculumService.setModuleActive(id, request.active());
    }

    @DeleteMapping("/modules/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteModule(@PathVariable Long id) {
        curriculumService.deleteModule(id);
    }

    // ---- chapters (in a module)
    @PostMapping("/modules/{moduleId}/chapters")
    @ResponseStatus(HttpStatus.CREATED)
    public ChapterNodeDto addChapter(@PathVariable Long moduleId, @Valid @RequestBody ChapterRequest request) {
        return curriculumService.addChapter(moduleId, request);
    }

    @PutMapping("/modules/{moduleId}/chapters/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorderChapters(@PathVariable Long moduleId, @Valid @RequestBody OrderRequest request) {
        curriculumService.reorderChapters(moduleId, request.ids());
    }

    @PutMapping("/chapters/{id}")
    public ChapterNodeDto updateChapter(@PathVariable Long id, @Valid @RequestBody ChapterRequest request) {
        return curriculumService.updateChapter(id, request);
    }

    /** Moves the chapter to another module of its programme. */
    @PutMapping("/chapters/{id}/module/{moduleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void moveChapter(@PathVariable Long id, @PathVariable Long moduleId) {
        curriculumService.moveChapter(id, moduleId);
    }

    @PatchMapping("/chapters/{id}/active")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setChapterActive(@PathVariable Long id, @Valid @RequestBody ActiveRequest request) {
        curriculumService.setChapterActive(id, request.active());
    }

    @DeleteMapping("/chapters/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteChapter(@PathVariable Long id) {
        curriculumService.deleteChapter(id);
    }

    // ---- courses
    @PostMapping("/chapters/{chapterId}/courses")
    @ResponseStatus(HttpStatus.CREATED)
    public CourseNodeDto addCourse(@PathVariable Long chapterId, @Valid @RequestBody CourseRequest request) {
        return curriculumService.addCourse(chapterId, request);
    }

    @PutMapping("/chapters/{chapterId}/courses/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorderCourses(@PathVariable Long chapterId, @Valid @RequestBody OrderRequest request) {
        curriculumService.reorderCourses(chapterId, request.ids());
    }

    @PutMapping("/courses/{id}")
    public CourseNodeDto updateCourse(@PathVariable Long id, @Valid @RequestBody CourseRequest request) {
        return curriculumService.updateCourse(id, request);
    }

    @PatchMapping("/courses/{id}/active")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setCourseActive(@PathVariable Long id, @Valid @RequestBody ActiveRequest request) {
        curriculumService.setCourseActive(id, request.active());
    }

    @DeleteMapping("/courses/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCourse(@PathVariable Long id) {
        curriculumService.deleteCourse(id);
    }

    // ---- lessons
    @PostMapping("/courses/{courseId}/lessons")
    @ResponseStatus(HttpStatus.CREATED)
    public LessonNodeDto addLesson(@PathVariable Long courseId, @Valid @RequestBody LessonRequest request) {
        return curriculumService.addLesson(courseId, request);
    }

    @PutMapping("/courses/{courseId}/lessons/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorderLessons(@PathVariable Long courseId, @Valid @RequestBody OrderRequest request) {
        curriculumService.reorderLessons(courseId, request.ids());
    }

    @PutMapping("/lessons/{id}")
    public LessonNodeDto updateLesson(@PathVariable Long id, @Valid @RequestBody LessonRequest request) {
        return curriculumService.updateLesson(id, request);
    }

    @PatchMapping("/lessons/{id}/active")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setLessonActive(@PathVariable Long id, @Valid @RequestBody ActiveRequest request) {
        curriculumService.setLessonActive(id, request.active());
    }

    @DeleteMapping("/lessons/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteLesson(@PathVariable Long id) {
        curriculumService.deleteLesson(id);
    }

    // ---- teacher assignment (one current teacher per programme)
    @PutMapping("/curricula/{id}/teacher")
    public AssignmentDto assignTeacher(@PathVariable Long id, @Valid @RequestBody AssignmentRequest request) {
        return assignmentService.assign(id, request.teacherId());
    }

    @DeleteMapping("/curricula/{id}/teacher")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeTeacher(@PathVariable Long id) {
        assignmentService.revoke(id);
    }
}
