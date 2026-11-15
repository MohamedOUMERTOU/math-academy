package com.mathacademy.service;

import com.mathacademy.enums.LessonState;
import com.mathacademy.dto.CategoryNodeDto;
import com.mathacademy.dto.CategoryRequest;
import com.mathacademy.dto.ChapterNodeDto;
import com.mathacademy.dto.ChapterRequest;
import com.mathacademy.dto.CurriculumOutlineDto;
import com.mathacademy.dto.CurriculumRequest;
import com.mathacademy.dto.CurriculumSummaryDto;
import com.mathacademy.dto.LessonNodeDto;
import com.mathacademy.dto.LessonRequest;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.entity.Category;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.SoftDeletable;
import com.mathacademy.entity.TeacherAssignment;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.CurriculumStatus;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.enums.MathLevel;
import com.mathacademy.enums.ResourceType;
import com.mathacademy.enums.Stream;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.CurriculumMapper;
import com.mathacademy.mapper.UserMapper;
import com.mathacademy.repository.CategoryRepository;
import com.mathacademy.repository.ChapterRepository;
import com.mathacademy.repository.CurriculumRepository;
import com.mathacademy.repository.EnrollmentRepository;
import com.mathacademy.repository.LessonContentRepository;
import com.mathacademy.repository.LessonRepository;
import com.mathacademy.repository.TeacherAssignmentRepository;
import com.mathacademy.service.storage.StorageService;
import com.mathacademy.service.storage.StoredObject;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.text.Normalizer;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The official structure Curriculum → Category → Chapter → Lesson. Every write is ADMIN only:
 * teachers never create, move, reorder or delete curriculum elements. Deletion is soft.
 */
@Service
@RequiredArgsConstructor
public class CurriculumService {

    /** How much of the tree a caller may see. */
    public enum OutlineView {
        /** Visible elements only (catalog, students). */
        PUBLIC,
        /** Everything, with assigned teachers and content status (administrators). */
        ADMIN
    }

    private final CurriculumRepository curriculumRepository;
    private final CategoryRepository categoryRepository;
    private final ChapterRepository chapterRepository;
    private final LessonRepository lessonRepository;
    private final LessonContentRepository contentRepository;
    private final TeacherAssignmentRepository assignmentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StorageService storageService;
    private final StorageCleanup storageCleanup;
    private final AuditService auditService;

    // ------------------------------------------------------------------ public catalog

    @Transactional(readOnly = true)
    public PageResponse<CurriculumSummaryDto> searchPublished(String query, MathLevel level, Stream stream, Pageable pageable) {
        return PageResponse.of(curriculumRepository.findAll(filters(query, level, stream, CurriculumStatus.PUBLISHED), pageable)
                .map(CurriculumMapper::toSummary));
    }

    @Transactional(readOnly = true)
    public List<CurriculumSummaryDto> featured() {
        List<Curriculum> list = curriculumRepository.findTop6ByStatusAndFeaturedTrueOrderByCreatedAtDesc(CurriculumStatus.PUBLISHED);
        if (list.isEmpty()) {
            list = curriculumRepository.findTop6ByStatusOrderByCreatedAtDesc(CurriculumStatus.PUBLISHED);
        }
        return list.stream().map(CurriculumMapper::toSummary).toList();
    }

    @Transactional(readOnly = true)
    public CurriculumOutlineDto publicOutline(Long id) {
        Curriculum c = findPublished(id);
        return outline(c, OutlineView.PUBLIC, null);
    }

    @Transactional(readOnly = true)
    public org.springframework.core.io.Resource loadThumbnail(Long id) {
        Curriculum c = findCurriculum(id);
        if (c.getThumbnailKey() == null || !storageService.exists(c.getThumbnailKey())) {
            throw new NotFoundException("Thumbnail of curriculum", id);
        }
        return storageService.load(c.getThumbnailKey());
    }

    // ------------------------------------------------------------------ admin: curricula

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public PageResponse<CurriculumSummaryDto> search(String query, CurriculumStatus status, Pageable pageable) {
        return PageResponse.of(curriculumRepository.findAll(filters(query, null, null, status), pageable)
                .map(CurriculumMapper::toSummary));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public CurriculumOutlineDto adminTree(Long id) {
        return outline(findCurriculum(id), OutlineView.ADMIN, null);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CurriculumSummaryDto createCurriculum(CurriculumRequest request) {
        Curriculum c = new Curriculum();
        apply(c, request);
        c.setSlug(uniqueSlug(request.title()));
        c.setStatus(CurriculumStatus.DRAFT);
        curriculumRepository.saveAndFlush(c);
        auditService.record("CURRICULUM_CREATED", "Curriculum", c.getId(), Map.of("title", c.getTitle()));
        return CurriculumMapper.toSummary(c);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CurriculumSummaryDto updateCurriculum(Long id, CurriculumRequest request) {
        Curriculum c = findCurriculum(id);
        apply(c, request);
        curriculumRepository.saveAndFlush(c);
        auditService.record("CURRICULUM_UPDATED", "Curriculum", id, Map.of("title", c.getTitle()));
        return CurriculumMapper.toSummary(c);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CurriculumSummaryDto changeStatus(Long id, CurriculumStatus status) {
        Curriculum c = findCurriculum(id);
        if (status == CurriculumStatus.PUBLISHED && CurriculumMapper.toSummary(c).lessonCount() == 0) {
            throw BusinessException.badRequest("Ajoutez au moins une leçon avant de publier le programme");
        }
        CurriculumStatus previous = c.getStatus();
        c.setStatus(status);
        curriculumRepository.saveAndFlush(c);
        auditService.record("CURRICULUM_STATUS_CHANGED", "Curriculum", id,
                Map.of("from", previous.name(), "to", status.name()));
        return CurriculumMapper.toSummary(c);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void deleteCurriculum(Long id) {
        Curriculum c = findCurriculum(id);
        if (enrollmentRepository.countByCurriculumIdAndStatusIn(id,
                EnumSet.of(EnrollmentStatus.PENDING, EnrollmentStatus.ACTIVE)) > 0) {
            throw BusinessException.conflict("Ce programme a des inscriptions en cours. Archivez-le au lieu de le supprimer.");
        }
        c.markDeleted();
        auditService.record("CURRICULUM_DELETED", "Curriculum", id, Map.of("title", c.getTitle()));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CurriculumSummaryDto uploadThumbnail(Long id, MultipartFile file) {
        Curriculum c = findCurriculum(id);
        FileValidation.validate(file, ResourceType.IMAGE);
        StoredObject stored = storageService.store("curricula/" + id + "/thumbnail", file);
        String previous = c.getThumbnailKey();
        c.setThumbnailKey(stored.key());
        curriculumRepository.saveAndFlush(c);
        storageCleanup.deleteAfterCommit(previous == null ? List.of() : List.of(previous));
        return CurriculumMapper.toSummary(c);
    }

    // ------------------------------------------------------------------ admin: categories

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CategoryNodeDto addCategory(Long curriculumId, CategoryRequest request) {
        Curriculum curriculum = findCurriculum(curriculumId);
        Category c = new Category();
        c.setCurriculum(curriculum);
        c.setName(request.name().trim());
        c.setDescription(trimToNull(request.description()));
        c.setPosition(categoryRepository.maxPosition(curriculumId) + 1);
        categoryRepository.saveAndFlush(c);
        auditService.record("CATEGORY_CREATED", "Category", c.getId(), Map.of("curriculumId", curriculumId, "name", c.getName()));
        return categoryNode(c, List.of());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CategoryNodeDto updateCategory(Long id, CategoryRequest request) {
        Category c = findCategory(id);
        c.setName(request.name().trim());
        c.setDescription(trimToNull(request.description()));
        categoryRepository.saveAndFlush(c);
        auditService.record("CATEGORY_UPDATED", "Category", id, Map.of("name", c.getName()));
        return categoryNode(c, List.of());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void setCategoryActive(Long id, boolean active) {
        Category c = findCategory(id);
        c.setActive(active);
        auditService.record(active ? "CATEGORY_ACTIVATED" : "CATEGORY_DEACTIVATED", "Category", id);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void deleteCategory(Long id) {
        Category c = findCategory(id);
        c.markDeleted();
        auditService.record("CATEGORY_DELETED", "Category", id, Map.of("name", c.getName()));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void reorderCategories(Long curriculumId, List<Long> ids) {
        findCurriculum(curriculumId);
        reorder(categoryRepository.findByCurriculumIdOrderByPositionAsc(curriculumId), ids, Category::getId, Category::setPosition);
        auditService.record("CATEGORIES_REORDERED", "Curriculum", curriculumId, Map.of("order", ids));
    }

    // ------------------------------------------------------------------ admin: chapters

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ChapterNodeDto addChapter(Long categoryId, ChapterRequest request) {
        Category category = findCategory(categoryId);
        Chapter c = new Chapter();
        c.setCategory(category);
        c.setTitle(request.title().trim());
        c.setDescription(trimToNull(request.description()));
        c.setPosition(chapterRepository.maxPosition(categoryId) + 1);
        chapterRepository.saveAndFlush(c);
        auditService.record("CHAPTER_CREATED", "Chapter", c.getId(), Map.of("categoryId", categoryId, "title", c.getTitle()));
        return chapterNode(c, List.of());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ChapterNodeDto updateChapter(Long id, ChapterRequest request) {
        Chapter c = findChapter(id);
        c.setTitle(request.title().trim());
        c.setDescription(trimToNull(request.description()));
        chapterRepository.saveAndFlush(c);
        auditService.record("CHAPTER_UPDATED", "Chapter", id, Map.of("title", c.getTitle()));
        return chapterNode(c, List.of());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void setChapterActive(Long id, boolean active) {
        Chapter c = findChapter(id);
        c.setActive(active);
        auditService.record(active ? "CHAPTER_ACTIVATED" : "CHAPTER_DEACTIVATED", "Chapter", id);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void deleteChapter(Long id) {
        Chapter c = findChapter(id);
        c.markDeleted();
        auditService.record("CHAPTER_DELETED", "Chapter", id, Map.of("title", c.getTitle()));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void reorderChapters(Long categoryId, List<Long> ids) {
        findCategory(categoryId);
        reorder(chapterRepository.findByCategoryIdOrderByPositionAsc(categoryId), ids, Chapter::getId, Chapter::setPosition);
        auditService.record("CHAPTERS_REORDERED", "Category", categoryId, Map.of("order", ids));
    }

    // ------------------------------------------------------------------ admin: lessons

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public LessonNodeDto addLesson(Long chapterId, LessonRequest request) {
        Chapter chapter = findChapter(chapterId);
        Lesson l = new Lesson();
        l.setChapter(chapter);
        applyLesson(l, request);
        l.setPosition(lessonRepository.maxPosition(chapterId) + 1);
        lessonRepository.saveAndFlush(l);
        auditService.record("LESSON_CREATED", "Lesson", l.getId(), Map.of("chapterId", chapterId, "title", l.getTitle()));
        return lessonNode(l, null, false, null, null);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public LessonNodeDto updateLesson(Long id, LessonRequest request) {
        Lesson l = findLesson(id);
        applyLesson(l, request);
        lessonRepository.saveAndFlush(l);
        auditService.record("LESSON_UPDATED", "Lesson", id, Map.of("title", l.getTitle()));
        return lessonNode(l, null, false, null, null);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void setLessonActive(Long id, boolean active) {
        Lesson l = findLesson(id);
        l.setActive(active);
        auditService.record(active ? "LESSON_ACTIVATED" : "LESSON_DEACTIVATED", "Lesson", id);
    }

    /** Soft-deletes the lesson and ends its teacher assignment; content and progress rows are kept. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void deleteLesson(Long id) {
        Lesson l = findLesson(id);
        l.markDeleted();
        assignmentRepository.findByLessonIdAndRevokedAtIsNull(id).ifPresent(a -> a.setRevokedAt(Instant.now()));
        auditService.record("LESSON_DELETED", "Lesson", id, Map.of("title", l.getTitle()));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void reorderLessons(Long chapterId, List<Long> ids) {
        findChapter(chapterId);
        reorder(lessonRepository.findByChapterIdOrderByPositionAsc(chapterId), ids, Lesson::getId, Lesson::setPosition);
        auditService.record("LESSONS_REORDERED", "Chapter", chapterId, Map.of("order", ids));
    }

    // ------------------------------------------------------------------ tree

    /**
     * Builds the curriculum tree. PUBLIC hides inactive elements; ADMIN shows everything with teachers and
     * content status. {@code lessonStates} (students) fills {@link LessonNodeDto#completed()} and
     * {@link LessonNodeDto#state()}.
     */
    @Transactional(readOnly = true)
    public CurriculumOutlineDto outline(Curriculum c, OutlineView view, Map<Long, LessonState> lessonStates) {
        boolean admin = view == OutlineView.ADMIN;
        List<Lesson> allLessons = c.getCategories().stream()
                .flatMap(ca -> ca.getChapters().stream())
                .flatMap(ch -> ch.getLessons().stream())
                .toList();
        List<Long> lessonIds = allLessons.stream().map(Lesson::getId).toList();

        Set<Long> published = new HashSet<>();
        Map<Long, ContentStatus> working = new HashMap<>();
        Map<Long, TeacherAssignment> teachers = Map.of();
        if (!lessonIds.isEmpty()) {
            for (LessonContent lc : contentRepository.findByLessonIdInAndStatusIn(lessonIds,
                    EnumSet.of(ContentStatus.PUBLISHED, ContentStatus.DRAFT, ContentStatus.PENDING, ContentStatus.REJECTED))) {
                if (lc.getStatus() == ContentStatus.PUBLISHED) {
                    published.add(lc.getLesson().getId());
                } else {
                    working.put(lc.getLesson().getId(), lc.getStatus());
                }
            }
            if (admin) {
                teachers = assignmentRepository.findByLessonIdInAndRevokedAtIsNull(lessonIds).stream()
                        .collect(Collectors.toMap(a -> a.getLesson().getId(), Function.identity()));
            }
        }

        List<CategoryNodeDto> categories = new ArrayList<>();
        for (Category ca : c.getCategories()) {
            if (!admin && !ca.isActive()) {
                continue;
            }
            List<ChapterNodeDto> chapters = new ArrayList<>();
            for (Chapter ch : ca.getChapters()) {
                if (!admin && !ch.isActive()) {
                    continue;
                }
                List<LessonNodeDto> lessons = new ArrayList<>();
                for (Lesson l : ch.getLessons()) {
                    if (!admin && !l.isActive()) {
                        continue;
                    }
                    TeacherAssignment a = teachers.get(l.getId());
                    LessonState state = lessonStates == null ? null
                            : lessonStates.getOrDefault(l.getId(), LessonState.NOT_STARTED);
                    lessons.add(lessonNode(l, a, published.contains(l.getId()),
                            admin ? working.get(l.getId()) : null, state));
                }
                chapters.add(chapterNode(ch, lessons));
            }
            categories.add(categoryNode(ca, chapters));
        }
        long enrolled = enrollmentRepository.countByCurriculumIdAndStatusIn(c.getId(),
                EnumSet.of(EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED));
        return new CurriculumOutlineDto(CurriculumMapper.toSummary(c), c.getDescription(), categories, enrolled);
    }

    // ------------------------------------------------------------------ lookups

    public Curriculum findCurriculum(Long id) {
        return curriculumRepository.findById(id).orElseThrow(() -> new NotFoundException("Curriculum", id));
    }

    public Curriculum findPublished(Long id) {
        return curriculumRepository.findById(id)
                .filter(c -> c.getStatus() == CurriculumStatus.PUBLISHED)
                .orElseThrow(() -> new NotFoundException("Curriculum", id));
    }

    /** Lesson that is not deleted itself nor through a parent. */
    public Lesson findLesson(Long id) {
        Lesson l = lessonRepository.findById(id).orElseThrow(() -> new NotFoundException("Lesson", id));
        Chapter ch = l.getChapter();
        if (ch.isDeleted() || ch.getCategory().isDeleted() || ch.getCategory().getCurriculum().isDeleted()) {
            throw new NotFoundException("Lesson", id);
        }
        return l;
    }

    private Category findCategory(Long id) {
        return categoryRepository.findById(id)
                .filter(c -> !c.getCurriculum().isDeleted())
                .orElseThrow(() -> new NotFoundException("Category", id));
    }

    private Chapter findChapter(Long id) {
        return chapterRepository.findById(id)
                .filter(c -> !c.getCategory().isDeleted() && !c.getCategory().getCurriculum().isDeleted())
                .orElseThrow(() -> new NotFoundException("Chapter", id));
    }

    // ------------------------------------------------------------------ helpers

    private static <T extends SoftDeletable> void reorder(List<T> children, List<Long> ids,
                                                          Function<T, Long> idOf,
                                                          java.util.function.BiConsumer<T, Integer> setPosition) {
        Map<Long, T> byId = children.stream().collect(Collectors.toMap(idOf, Function.identity()));
        if (ids.size() != byId.size() || !byId.keySet().equals(new HashSet<>(ids))) {
            throw BusinessException.badRequest("Le nouvel ordre doit contenir chaque élément une seule fois");
        }
        for (int i = 0; i < ids.size(); i++) {
            setPosition.accept(byId.get(ids.get(i)), i + 1);
        }
    }

    private void apply(Curriculum c, CurriculumRequest r) {
        c.setTitle(r.title().trim());
        c.setDescription(r.description().trim());
        if (r.stream() != null && !r.stream().existsAt(r.level())) {
            throw BusinessException.badRequest("La filière choisie n'existe pas à ce niveau");
        }
        c.setLevel(r.level());
        c.setStream(r.stream());
        c.setPrice(r.price());
        if (r.featured() != null) {
            c.setFeatured(r.featured());
        }
    }

    private static void applyLesson(Lesson l, LessonRequest r) {
        l.setTitle(r.title().trim());
        l.setSummary(trimToNull(r.summary()));
        l.setEstimatedMinutes(r.estimatedMinutes());
    }

    private String uniqueSlug(String title) {
        String base = Normalizer.normalize(title, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        if (base.isEmpty()) {
            base = "curriculum";
        }
        base = base.length() > 200 ? base.substring(0, 200) : base;
        String slug = base;
        for (int i = 2; curriculumRepository.existsBySlug(slug); i++) {
            slug = base + "-" + i;
        }
        return slug;
    }

    private static Specification<Curriculum> filters(String query, MathLevel level, Stream stream, CurriculumStatus status) {
        List<Specification<Curriculum>> parts = new ArrayList<>();
        if (status != null) {
            parts.add((root, q, cb) -> cb.equal(root.get("status"), status));
        }
        if (level != null) {
            parts.add((root, q, cb) -> cb.equal(root.get("level"), level));
        }
        if (stream != null) {
            parts.add((root, q, cb) -> cb.equal(root.get("stream"), stream));
        }
        if (StringUtils.hasText(query)) {
            String pattern = SearchPatterns.contains(query);
            parts.add((root, q, cb) -> cb.or(
                    cb.like(cb.lower(root.get("title")), pattern, '\\'),
                    cb.like(cb.lower(root.get("description")), pattern, '\\')));
        }
        return Specification.allOf(parts);
    }

    private static CategoryNodeDto categoryNode(Category c, List<ChapterNodeDto> chapters) {
        return new CategoryNodeDto(c.getId(), c.getName(), c.getDescription(), c.getPosition(), c.isActive(), chapters);
    }

    private static ChapterNodeDto chapterNode(Chapter c, List<LessonNodeDto> lessons) {
        return new ChapterNodeDto(c.getId(), c.getTitle(), c.getDescription(), c.getPosition(), c.isActive(), lessons);
    }

    private static LessonNodeDto lessonNode(Lesson l, TeacherAssignment a, boolean available,
                                            ContentStatus workingStatus, LessonState state) {
        return new LessonNodeDto(l.getId(), l.getTitle(), l.getSummary(), l.getPosition(), l.getEstimatedMinutes(),
                l.isActive(), a == null ? null : UserMapper.toTeacherSummary(a.getTeacher()), available, workingStatus,
                state == null ? null : state == LessonState.MASTERED, state);
    }

    private static String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
