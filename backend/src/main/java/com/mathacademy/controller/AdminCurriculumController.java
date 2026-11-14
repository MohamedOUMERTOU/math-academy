package com.mathacademy.controller;

import com.mathacademy.dto.ActiveRequest;
import com.mathacademy.dto.AssignmentDto;
import com.mathacademy.dto.AssignmentRequest;
import com.mathacademy.dto.CategoryNodeDto;
import com.mathacademy.dto.CategoryRequest;
import com.mathacademy.dto.ChapterNodeDto;
import com.mathacademy.dto.ChapterRequest;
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

    // ---- categories
    @PostMapping("/curricula/{curriculumId}/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public CategoryNodeDto addCategory(@PathVariable Long curriculumId, @Valid @RequestBody CategoryRequest request) {
        return curriculumService.addCategory(curriculumId, request);
    }

    @PutMapping("/curricula/{curriculumId}/categories/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorderCategories(@PathVariable Long curriculumId, @Valid @RequestBody OrderRequest request) {
        curriculumService.reorderCategories(curriculumId, request.ids());
    }

    @PutMapping("/categories/{id}")
    public CategoryNodeDto updateCategory(@PathVariable Long id, @Valid @RequestBody CategoryRequest request) {
        return curriculumService.updateCategory(id, request);
    }

    @PatchMapping("/categories/{id}/active")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setCategoryActive(@PathVariable Long id, @Valid @RequestBody ActiveRequest request) {
        curriculumService.setCategoryActive(id, request.active());
    }

    @DeleteMapping("/categories/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCategory(@PathVariable Long id) {
        curriculumService.deleteCategory(id);
    }

    // ---- chapters
    @PostMapping("/categories/{categoryId}/chapters")
    @ResponseStatus(HttpStatus.CREATED)
    public ChapterNodeDto addChapter(@PathVariable Long categoryId, @Valid @RequestBody ChapterRequest request) {
        return curriculumService.addChapter(categoryId, request);
    }

    @PutMapping("/categories/{categoryId}/chapters/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorderChapters(@PathVariable Long categoryId, @Valid @RequestBody OrderRequest request) {
        curriculumService.reorderChapters(categoryId, request.ids());
    }

    @PutMapping("/chapters/{id}")
    public ChapterNodeDto updateChapter(@PathVariable Long id, @Valid @RequestBody ChapterRequest request) {
        return curriculumService.updateChapter(id, request);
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

    // ---- lessons
    @PostMapping("/chapters/{chapterId}/lessons")
    @ResponseStatus(HttpStatus.CREATED)
    public LessonNodeDto addLesson(@PathVariable Long chapterId, @Valid @RequestBody LessonRequest request) {
        return curriculumService.addLesson(chapterId, request);
    }

    @PutMapping("/chapters/{chapterId}/lessons/order")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reorderLessons(@PathVariable Long chapterId, @Valid @RequestBody OrderRequest request) {
        curriculumService.reorderLessons(chapterId, request.ids());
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

    // ---- teacher assignment (one current teacher per lesson)
    @PutMapping("/lessons/{id}/teacher")
    public AssignmentDto assignTeacher(@PathVariable Long id, @Valid @RequestBody AssignmentRequest request) {
        return assignmentService.assign(id, request.teacherId());
    }

    @DeleteMapping("/lessons/{id}/teacher")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeTeacher(@PathVariable Long id) {
        assignmentService.revoke(id);
    }
}
