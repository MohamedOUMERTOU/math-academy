package com.mathacademy.service;

import com.mathacademy.dto.ChapterNodeDto;
import com.mathacademy.dto.ChapterRequest;
import com.mathacademy.dto.CourseNodeDto;
import com.mathacademy.dto.CourseRequest;
import com.mathacademy.dto.CurriculumOutlineDto;
import com.mathacademy.dto.CurriculumRequest;
import com.mathacademy.dto.CurriculumSummaryDto;
import com.mathacademy.dto.LessonNodeDto;
import com.mathacademy.dto.LessonRequest;
import com.mathacademy.dto.ModuleNodeDto;
import com.mathacademy.dto.ModuleRequest;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.dto.SemesterNodeDto;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.Course;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Exam;
import com.mathacademy.entity.Lesson;
import com.mathacademy.entity.LessonContent;
import com.mathacademy.entity.Semester;
import com.mathacademy.entity.SemesterModule;
import com.mathacademy.entity.SoftDeletable;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.enums.CurriculumStatus;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.enums.LessonState;
import com.mathacademy.enums.MathLevel;
import com.mathacademy.enums.ResourceType;
import com.mathacademy.enums.Stream;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.CurriculumMapper;
import com.mathacademy.mapper.UserMapper;
import com.mathacademy.repository.ChapterRepository;
import com.mathacademy.repository.ChapterSeriesRepository;
import com.mathacademy.repository.ChapterTipRepository;
import com.mathacademy.repository.CourseRepository;
import com.mathacademy.repository.CurriculumRepository;
import com.mathacademy.repository.EnrollmentRepository;
import com.mathacademy.repository.ExamRepository;
import com.mathacademy.repository.ExerciseRepository;
import com.mathacademy.repository.LessonContentRepository;
import com.mathacademy.repository.LessonRepository;
import com.mathacademy.repository.QuizRepository;
import com.mathacademy.repository.SemesterModuleRepository;
import com.mathacademy.repository.SemesterRepository;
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
import java.util.ArrayList;
import java.util.Collection;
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
 * The official structure Curriculum → Semester (2) → Module → Chapter → Course → Lesson. Every write is ADMIN only:
 * teachers never create, move, reorder or delete curriculum elements. Deletion is soft. The two semesters are
 * created with the curriculum and cannot be added or removed.
 */
@Service
@RequiredArgsConstructor
public class CurriculumService {

    /** How much of the tree a caller may see. */
    public enum OutlineView {
        /** Visible elements only (catalog, students), with counts of published items. */
        PUBLIC,
        /** Everything, with the teacher, content status and counts of all items (administrators, the teacher). */
        ADMIN
    }

    private static final int SEMESTERS = 2;

    private final CurriculumRepository curriculumRepository;
    private final SemesterRepository semesterRepository;
    private final SemesterModuleRepository moduleRepository;
    private final ChapterRepository chapterRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;
    private final LessonContentRepository contentRepository;
    private final TeacherAssignmentRepository assignmentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final QuizRepository quizRepository;
    private final ExerciseRepository exerciseRepository;
    private final ChapterSeriesRepository seriesRepository;
    private final ChapterTipRepository tipRepository;
    private final ExamRepository examRepository;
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
        var page = curriculumRepository.findAll(filters(query, null, null, status), pageable);
        List<Long> ids = page.getContent().stream().map(Curriculum::getId).toList();
        Map<Long, com.mathacademy.dto.TeacherSummaryDto> teachers = ids.isEmpty() ? Map.of()
                : assignmentRepository.findByCurriculumIdInAndRevokedAtIsNull(ids).stream()
                .collect(Collectors.toMap(a -> a.getCurriculum().getId(), a -> UserMapper.toTeacherSummary(a.getTeacher())));
        return PageResponse.of(page.map(c -> CurriculumMapper.toSummary(c, teachers.get(c.getId()))));
    }

    /** Changes the programme's rules: content approval and open enrollment. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CurriculumSummaryDto updateOptions(Long id, com.mathacademy.dto.CurriculumOptionsRequest request) {
        Curriculum c = findCurriculum(id);
        if (request.contentApprovalRequired() != null) {
            c.setContentApprovalRequired(request.contentApprovalRequired());
        }
        if (request.openEnrollment() != null) {
            c.setOpenEnrollment(request.openEnrollment());
        }
        curriculumRepository.saveAndFlush(c);
        auditService.record("CURRICULUM_OPTIONS_CHANGED", "Curriculum", id, Map.of(
                "contentApprovalRequired", c.isContentApprovalRequired(), "openEnrollment", c.isOpenEnrollment()));
        return CurriculumMapper.toSummary(c);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public CurriculumOutlineDto adminTree(Long id) {
        return outline(findCurriculum(id), OutlineView.ADMIN, null);
    }

    /** Creates the curriculum with its two semesters. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CurriculumSummaryDto createCurriculum(CurriculumRequest request) {
        Curriculum c = new Curriculum();
        apply(c, request);
        c.setSlug(uniqueSlug(request.title()));
        c.setStatus(CurriculumStatus.DRAFT);
        curriculumRepository.saveAndFlush(c);
        for (int number = 1; number <= SEMESTERS; number++) {
            Semester s = new Semester();
            s.setCurriculum(c);
            s.setNumber(number);
            semesterRepository.save(s);
            c.getSemesters().add(s);
        }
        semesterRepository.flush();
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
        assignmentRepository.findByCurriculumIdAndRevokedAtIsNull(id).ifPresent(a -> a.setRevokedAt(java.time.Instant.now()));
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

    // ------------------------------------------------------------------ admin: modules

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ModuleNodeDto addModule(Long semesterId, ModuleRequest request) {
        Semester semester = findSemester(semesterId);
        SemesterModule m = new SemesterModule();
        m.setSemester(semester);
        m.setTitle(request.title().trim());
        m.setDescription(trimToNull(request.description()));
        m.setPosition(moduleRepository.maxPosition(semesterId) + 1);
        moduleRepository.saveAndFlush(m);
        auditService.record("MODULE_CREATED", "Module", m.getId(), Map.of("semesterId", semesterId, "title", m.getTitle()));
        return moduleNode(m, List.of());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ModuleNodeDto updateModule(Long id, ModuleRequest request) {
        SemesterModule m = findModule(id);
        m.setTitle(request.title().trim());
        m.setDescription(trimToNull(request.description()));
        moduleRepository.saveAndFlush(m);
        auditService.record("MODULE_UPDATED", "Module", id, Map.of("title", m.getTitle()));
        return moduleNode(m, List.of());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void setModuleActive(Long id, boolean active) {
        SemesterModule m = findModule(id);
        m.setActive(active);
        auditService.record(active ? "MODULE_ACTIVATED" : "MODULE_DEACTIVATED", "Module", id);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void deleteModule(Long id) {
        SemesterModule m = findModule(id);
        m.markDeleted();
        auditService.record("MODULE_DELETED", "Module", id, Map.of("title", m.getTitle()));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void reorderModules(Long semesterId, List<Long> ids) {
        findSemester(semesterId);
        reorder(moduleRepository.findBySemesterIdOrderByPositionAsc(semesterId), ids, SemesterModule::getId, SemesterModule::setPosition);
        auditService.record("MODULES_REORDERED", "Semester", semesterId, Map.of("order", ids));
    }

    // ------------------------------------------------------------------ admin: chapters

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ChapterNodeDto addChapter(Long moduleId, ChapterRequest request) {
        SemesterModule module = findModule(moduleId);
        Chapter c = new Chapter();
        c.setModule(module);
        c.setSemester(module.getSemester());
        c.setTitle(request.title().trim());
        c.setDescription(trimToNull(request.description()));
        c.setPosition(chapterRepository.maxPosition(moduleId) + 1);
        chapterRepository.saveAndFlush(c);
        auditService.record("CHAPTER_CREATED", "Chapter", c.getId(), Map.of("moduleId", moduleId, "title", c.getTitle()));
        return chapterNode(c, List.of(), Counts.NONE);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ChapterNodeDto updateChapter(Long id, ChapterRequest request) {
        Chapter c = findChapter(id);
        c.setTitle(request.title().trim());
        c.setDescription(trimToNull(request.description()));
        chapterRepository.saveAndFlush(c);
        auditService.record("CHAPTER_UPDATED", "Chapter", id, Map.of("title", c.getTitle()));
        return chapterNode(c, List.of(), Counts.NONE);
    }

    /** Moves a chapter to another module of its programme (any semester), at the end. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void moveChapter(Long id, Long moduleId) {
        Chapter c = findChapter(id);
        SemesterModule target = findModule(moduleId);
        if (!target.getSemester().getCurriculum().getId().equals(c.getCurriculum().getId())) {
            throw BusinessException.badRequest("Ce module n'appartient pas au programme du chapitre");
        }
        if (target.getId().equals(c.getModule().getId())) {
            return;
        }
        Long from = c.getModule().getId();
        c.setModule(target);
        c.setSemester(target.getSemester());
        c.setPosition(chapterRepository.maxPosition(target.getId()) + 1);
        chapterRepository.saveAndFlush(c);
        renumber(chapterRepository.findByModuleIdOrderByPositionAsc(from), Chapter::setPosition);
        auditService.record("CHAPTER_MOVED", "Chapter", id, Map.of("moduleId", moduleId));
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
    public void reorderChapters(Long moduleId, List<Long> ids) {
        findModule(moduleId);
        reorder(chapterRepository.findByModuleIdOrderByPositionAsc(moduleId), ids, Chapter::getId, Chapter::setPosition);
        auditService.record("CHAPTERS_REORDERED", "Module", moduleId, Map.of("order", ids));
    }

    // ------------------------------------------------------------------ admin: courses

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CourseNodeDto addCourse(Long chapterId, CourseRequest request) {
        Chapter chapter = findChapter(chapterId);
        Course c = new Course();
        c.setChapter(chapter);
        c.setTitle(request.title().trim());
        c.setDescription(trimToNull(request.description()));
        c.setPosition(courseRepository.maxPosition(chapterId) + 1);
        courseRepository.saveAndFlush(c);
        auditService.record("COURSE_CREATED", "Course", c.getId(), Map.of("chapterId", chapterId, "title", c.getTitle()));
        return courseNode(c, List.of());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public CourseNodeDto updateCourse(Long id, CourseRequest request) {
        Course c = findCourse(id);
        c.setTitle(request.title().trim());
        c.setDescription(trimToNull(request.description()));
        courseRepository.saveAndFlush(c);
        auditService.record("COURSE_UPDATED", "Course", id, Map.of("title", c.getTitle()));
        return courseNode(c, List.of());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void setCourseActive(Long id, boolean active) {
        Course c = findCourse(id);
        c.setActive(active);
        auditService.record(active ? "COURSE_ACTIVATED" : "COURSE_DEACTIVATED", "Course", id);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void deleteCourse(Long id) {
        Course c = findCourse(id);
        c.markDeleted();
        auditService.record("COURSE_DELETED", "Course", id, Map.of("title", c.getTitle()));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void reorderCourses(Long chapterId, List<Long> ids) {
        findChapter(chapterId);
        reorder(courseRepository.findByChapterIdOrderByPositionAsc(chapterId), ids, Course::getId, Course::setPosition);
        auditService.record("COURSES_REORDERED", "Chapter", chapterId, Map.of("order", ids));
    }

    // ------------------------------------------------------------------ admin: lessons

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public LessonNodeDto addLesson(Long courseId, LessonRequest request) {
        Course course = findCourse(courseId);
        Lesson l = new Lesson();
        l.setCourse(course);
        applyLesson(l, request);
        l.setPosition(lessonRepository.maxPosition(courseId) + 1);
        lessonRepository.saveAndFlush(l);
        auditService.record("LESSON_CREATED", "Lesson", l.getId(), Map.of("courseId", courseId, "title", l.getTitle()));
        return lessonNode(l, false, null, null);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public LessonNodeDto updateLesson(Long id, LessonRequest request) {
        Lesson l = findLesson(id);
        applyLesson(l, request);
        lessonRepository.saveAndFlush(l);
        auditService.record("LESSON_UPDATED", "Lesson", id, Map.of("title", l.getTitle()));
        return lessonNode(l, false, null, null);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void setLessonActive(Long id, boolean active) {
        Lesson l = findLesson(id);
        l.setActive(active);
        auditService.record(active ? "LESSON_ACTIVATED" : "LESSON_DEACTIVATED", "Lesson", id);
    }

    /** Soft-deletes the lesson; content and progress rows are kept. */
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void deleteLesson(Long id) {
        Lesson l = findLesson(id);
        l.markDeleted();
        auditService.record("LESSON_DELETED", "Lesson", id, Map.of("title", l.getTitle()));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void reorderLessons(Long courseId, List<Long> ids) {
        findCourse(courseId);
        reorder(lessonRepository.findByCourseIdOrderByPositionAsc(courseId), ids, Lesson::getId, Lesson::setPosition);
        auditService.record("LESSONS_REORDERED", "Course", courseId, Map.of("order", ids));
    }

    // ------------------------------------------------------------------ tree

    /** How many items of each kind a chapter has. */
    private record Counts(int quizzes, int exercises, int series, int tips) {
        static final Counts NONE = new Counts(0, 0, 0, 0);
    }

    /**
     * Builds the curriculum tree. PUBLIC hides inactive elements and counts published items only; ADMIN shows
     * everything with the teacher, the content status of each lesson, and all items. {@code lessonStates}
     * (students) fills {@link LessonNodeDto#completed()} and {@link LessonNodeDto#state()}.
     */
    @Transactional(readOnly = true)
    public CurriculumOutlineDto outline(Curriculum c, OutlineView view, Map<Long, LessonState> lessonStates) {
        boolean admin = view == OutlineView.ADMIN;
        List<Chapter> allChapters = c.getSemesters().stream().flatMap(s -> s.chapters().stream()).toList();
        List<Long> chapterIds = allChapters.stream().map(Chapter::getId).toList();
        List<Long> lessonIds = allChapters.stream()
                .flatMap(ch -> ch.getCourses().stream())
                .flatMap(co -> co.getLessons().stream())
                .map(Lesson::getId).toList();

        Set<Long> published = new HashSet<>();
        Map<Long, ContentStatus> working = new HashMap<>();
        if (!lessonIds.isEmpty()) {
            for (LessonContent lc : contentRepository.findByLessonIdInAndStatusIn(lessonIds,
                    EnumSet.of(ContentStatus.PUBLISHED, ContentStatus.DRAFT, ContentStatus.PENDING, ContentStatus.REJECTED))) {
                if (lc.getStatus() == ContentStatus.PUBLISHED) {
                    published.add(lc.getLesson().getId());
                } else {
                    working.put(lc.getLesson().getId(), lc.getStatus());
                }
            }
        }
        Map<Long, Counts> counts = chapterIds.isEmpty() ? Map.of() : counts(chapterIds, admin);
        Map<Long, Integer> controls = controlCounts(c.getSemesters().stream().map(Semester::getId).toList(), admin);

        List<SemesterNodeDto> semesters = new ArrayList<>();
        for (Semester s : c.getSemesters()) {
          List<ModuleNodeDto> modules = new ArrayList<>();
          for (SemesterModule m : s.getModules()) {
            if (!admin && !m.isActive()) {
                continue;
            }
            List<ChapterNodeDto> chapters = new ArrayList<>();
            for (Chapter ch : m.getChapters()) {
                if (!admin && !ch.isActive()) {
                    continue;
                }
                List<CourseNodeDto> courses = new ArrayList<>();
                for (Course co : ch.getCourses()) {
                    if (!admin && !co.isActive()) {
                        continue;
                    }
                    List<LessonNodeDto> lessons = new ArrayList<>();
                    for (Lesson l : co.getLessons()) {
                        if (!admin && !l.isActive()) {
                            continue;
                        }
                        LessonState state = lessonStates == null ? null
                                : lessonStates.getOrDefault(l.getId(), LessonState.NOT_STARTED);
                        lessons.add(lessonNode(l, published.contains(l.getId()),
                                admin ? working.get(l.getId()) : null, state));
                    }
                    courses.add(courseNode(co, lessons));
                }
                chapters.add(chapterNode(ch, courses, counts.getOrDefault(ch.getId(), Counts.NONE)));
            }
            modules.add(moduleNode(m, chapters));
          }
          semesters.add(new SemesterNodeDto(s.getId(), s.getNumber(), modules, controls.getOrDefault(s.getId(), 0)));
        }
        long enrolled = enrollmentRepository.countByCurriculumIdAndStatusIn(c.getId(),
                EnumSet.of(EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED));
        var teacher = admin ? assignmentRepository.findByCurriculumIdAndRevokedAtIsNull(c.getId())
                .map(a -> UserMapper.toTeacherSummary(a.getTeacher())).orElse(null) : null;
        return new CurriculumOutlineDto(CurriculumMapper.toSummary(c), c.getDescription(), semesters, enrolled, teacher);
    }

    /** The programme's current teacher, if one is assigned. */
    @Transactional(readOnly = true)
    public java.util.Optional<com.mathacademy.dto.TeacherSummaryDto> teacherOf(Long curriculumId) {
        return assignmentRepository.findByCurriculumIdAndRevokedAtIsNull(curriculumId)
                .map(a -> UserMapper.toTeacherSummary(a.getTeacher()));
    }

    private Map<Long, Counts> counts(List<Long> chapterIds, boolean all) {
        Map<Long, Integer> quizzes = all
                ? countBy(quizRepository.findByChapterIdIn(chapterIds), q -> q.getChapter().getId())
                : countBy(quizRepository.findByChapterIdInAndStatus(chapterIds, ContentStatus.PUBLISHED), q -> q.getChapter().getId());
        Map<Long, Integer> exercises = all
                ? countBy(exerciseRepository.findByChapterIdIn(chapterIds), e -> e.getChapter().getId())
                : countBy(exerciseRepository.findByChapterIdInAndStatus(chapterIds, ContentStatus.PUBLISHED), e -> e.getChapter().getId());
        Map<Long, Integer> series = all
                ? countBy(seriesRepository.findByChapterIdIn(chapterIds), s -> s.getChapter().getId())
                : countBy(seriesRepository.findByChapterIdInAndStatus(chapterIds, ContentStatus.PUBLISHED), s -> s.getChapter().getId());
        Map<Long, Integer> tips = all
                ? countBy(tipRepository.findByChapterIdIn(chapterIds), t -> t.getChapter().getId())
                : countBy(tipRepository.findByChapterIdInAndStatus(chapterIds, ContentStatus.PUBLISHED), t -> t.getChapter().getId());
        Map<Long, Counts> out = new HashMap<>();
        for (Long id : chapterIds) {
            out.put(id, new Counts(quizzes.getOrDefault(id, 0), exercises.getOrDefault(id, 0),
                    series.getOrDefault(id, 0), tips.getOrDefault(id, 0)));
        }
        return out;
    }

    private Map<Long, Integer> controlCounts(List<Long> semesterIds, boolean all) {
        if (semesterIds.isEmpty()) {
            return Map.of();
        }
        List<Exam> exams = examRepository.findBySemesterIdIn(semesterIds).stream()
                .filter(x -> all || x.getStatus() == ContentStatus.PUBLISHED).toList();
        return countBy(exams, x -> x.getSemester().getId());
    }

    private static <T> Map<Long, Integer> countBy(Collection<T> items, Function<T, Long> key) {
        Map<Long, Integer> out = new HashMap<>();
        for (T item : items) {
            out.merge(key.apply(item), 1, Integer::sum);
        }
        return out;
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
        Course co = l.getCourse();
        if (co.isDeleted() || co.getChapter().isDeleted() || co.getChapter().getModule().isDeleted()
                || co.getChapter().getCurriculum().isDeleted()) {
            throw new NotFoundException("Lesson", id);
        }
        return l;
    }

    /** Chapter that is not deleted itself nor through its module or curriculum. */
    public Chapter findChapter(Long id) {
        return chapterRepository.findById(id)
                .filter(c -> !c.getModule().isDeleted() && !c.getCurriculum().isDeleted())
                .orElseThrow(() -> new NotFoundException("Chapter", id));
    }

    public Semester findSemester(Long id) {
        return semesterRepository.findById(id)
                .filter(s -> !s.getCurriculum().isDeleted())
                .orElseThrow(() -> new NotFoundException("Semester", id));
    }

    private SemesterModule findModule(Long id) {
        return moduleRepository.findById(id)
                .filter(m -> !m.getSemester().getCurriculum().isDeleted())
                .orElseThrow(() -> new NotFoundException("Module", id));
    }

    private Course findCourse(Long id) {
        return courseRepository.findById(id)
                .filter(c -> !c.getChapter().isDeleted() && !c.getChapter().getModule().isDeleted()
                        && !c.getChapter().getCurriculum().isDeleted())
                .orElseThrow(() -> new NotFoundException("Course", id));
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

    private static <T> void renumber(List<T> items, java.util.function.BiConsumer<T, Integer> setPosition) {
        for (int i = 0; i < items.size(); i++) {
            setPosition.accept(items.get(i), i + 1);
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
        if (r.contentApprovalRequired() != null) {
            c.setContentApprovalRequired(r.contentApprovalRequired());
        }
        if (r.openEnrollment() != null) {
            c.setOpenEnrollment(r.openEnrollment());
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

    private static ModuleNodeDto moduleNode(SemesterModule m, List<ChapterNodeDto> chapters) {
        return new ModuleNodeDto(m.getId(), m.getTitle(), m.getDescription(), m.getPosition(), m.isActive(), chapters);
    }

    private static ChapterNodeDto chapterNode(Chapter c, List<CourseNodeDto> courses, Counts n) {
        return new ChapterNodeDto(c.getId(), c.getTitle(), c.getDescription(), c.getPosition(), c.isActive(), courses,
                n.quizzes(), n.exercises(), n.series(), n.tips());
    }

    private static CourseNodeDto courseNode(Course c, List<LessonNodeDto> lessons) {
        return new CourseNodeDto(c.getId(), c.getTitle(), c.getDescription(), c.getPosition(), c.isActive(), lessons);
    }

    private static LessonNodeDto lessonNode(Lesson l, boolean available, ContentStatus workingStatus, LessonState state) {
        return new LessonNodeDto(l.getId(), l.getTitle(), l.getSummary(), l.getPosition(), l.getEstimatedMinutes(),
                l.isActive(), available, workingStatus, state == null ? null : state == LessonState.MASTERED, state);
    }

    private static String trimToNull(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
