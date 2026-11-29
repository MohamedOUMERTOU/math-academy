package com.mathacademy.web;

import com.mathacademy.config.AcademyProperties;
import com.mathacademy.controller.AdminController;
import com.mathacademy.controller.AdminCurriculumController;
import com.mathacademy.controller.EnrollmentController;
import com.mathacademy.controller.PublicController;
import com.mathacademy.controller.StudentController;
import com.mathacademy.controller.TeacherController;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.security.SecurityConfig;
import com.mathacademy.service.AssessmentStatsService;
import com.mathacademy.service.AssignmentService;
import com.mathacademy.service.AuditService;
import com.mathacademy.service.ContactService;
import com.mathacademy.service.CurriculumService;
import com.mathacademy.service.SeriesService;
import com.mathacademy.service.DashboardService;
import com.mathacademy.service.EnrollmentService;
import com.mathacademy.service.ExamService;
import com.mathacademy.service.ExerciseService;
import com.mathacademy.service.QuizService;
import com.mathacademy.service.LessonContentService;
import com.mathacademy.service.ResourceService;
import com.mathacademy.service.SettingsService;
import com.mathacademy.service.UserProfileService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * URL-level authorization rules (the first layer). Services are mocked; their own @PreAuthorize and
 * assignment / enrollment rules are covered by the integration test.
 */
@WebMvcTest(controllers = {PublicController.class, AdminController.class, AdminCurriculumController.class,
        TeacherController.class, StudentController.class, EnrollmentController.class})
@Import({SecurityConfig.class, SecurityRulesWebMvcTest.TestConfig.class})
class SecurityRulesWebMvcTest {

    @TestConfiguration
    @EnableConfigurationProperties(AcademyProperties.class)
    static class TestConfig {
    }

    @Autowired MockMvc mvc;

    @MockitoBean JwtDecoder jwtDecoder;
    @MockitoBean CurriculumService curriculumService;
    @MockitoBean SeriesService seriesService;
    @MockitoBean com.mathacademy.service.TipService tipService;
    @MockitoBean com.mathacademy.service.ChapterWorkspaceService chapterWorkspaceService;
    @MockitoBean AssignmentService assignmentService;
    @MockitoBean LessonContentService lessonContentService;
    @MockitoBean ResourceService resourceService;
    @MockitoBean ExerciseService exerciseService;
    @MockitoBean QuizService quizService;
    @MockitoBean ExamService examService;
    @MockitoBean com.mathacademy.service.DiscussionService discussionService;
    @MockitoBean AssessmentStatsService assessmentStatsService;
    @MockitoBean EnrollmentService enrollmentService;
    @MockitoBean SettingsService settingsService;
    @MockitoBean AuditService auditService;
    @MockitoBean UserProfileService userProfileService;
    @MockitoBean DashboardService dashboardService;
    @MockitoBean ContactService contactService;

    private static RequestPostProcessor as(String role) {
        return jwt().jwt(j -> j.subject("user-" + role)).authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }

    @Test
    void publicCatalogIsOpenToAnonymousVisitors() throws Exception {
        when(curriculumService.searchPublished(any(), any(), any(), any())).thenReturn(new PageResponse<>(List.of(), 0, 12, 0, 0));
        mvc.perform(get("/api/public/curricula")).andExpect(status().isOk());
    }

    @Test
    void protectedEndpointsRequireAToken() throws Exception {
        mvc.perform(get("/api/admin/stats")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/student/dashboard")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/enrollments/mine")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/teacher/lessons")).andExpect(status().isUnauthorized());
    }

    @Test
    void adminAreaIsForbiddenToStudentsAndTeachers() throws Exception {
        mvc.perform(get("/api/admin/stats").with(as("STUDENT"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/stats").with(as("TEACHER"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/stats").with(as("ADMIN"))).andExpect(status().isOk());
    }

    @Test
    void teachersCannotTouchTheCurriculumStructure() throws Exception {
        String chapter = "{\"title\":\"New chapter\"}";
        mvc.perform(post("/api/admin/semesters/1/chapters").with(as("TEACHER"))
                        .contentType(MediaType.APPLICATION_JSON).content(chapter))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/semesters/1/chapters").with(as("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content(chapter))
                .andExpect(status().isCreated());
    }

    @Test
    void teacherAreaAllowsTeachersAndAdminsOnly() throws Exception {
        mvc.perform(get("/api/teacher/dashboard").with(as("STUDENT"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/teacher/dashboard").with(as("TEACHER"))).andExpect(status().isOk());
        mvc.perform(get("/api/teacher/dashboard").with(as("ADMIN"))).andExpect(status().isOk());
    }

    @Test
    void studentAreaIsForStudents() throws Exception {
        mvc.perform(get("/api/student/dashboard").with(as("TEACHER"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/student/dashboard").with(as("STUDENT"))).andExpect(status().isOk());
    }

    @Test
    void invalidContactFormReturnsValidationProblem() throws Exception {
        mvc.perform(post("/api/public/contact")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\",\"email\":\"not-an-email\",\"subject\":\"Hi\",\"message\":\"Hello\"}"))
                .andExpect(status().isBadRequest());
    }
}
