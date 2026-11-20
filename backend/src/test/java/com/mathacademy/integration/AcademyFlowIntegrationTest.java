package com.mathacademy.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mathacademy.service.KeycloakAdminService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end flow against a real PostgreSQL (Testcontainers) with Flyway migrations:
 * admin builds the curriculum → assigns a teacher → teacher writes versioned content → review workflow →
 * admin-approved enrollment → protected study → progress. Keycloak is replaced by JWTs built in the test;
 * the Admin API client is mocked. Skipped automatically when Docker is not available.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
class AcademyFlowIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    static final Path STORAGE_ROOT;

    static {
        try {
            STORAGE_ROOT = Files.createTempDirectory("academy-storage");
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void storage(DynamicPropertyRegistry registry) {
        registry.add("academy.storage.local-root", STORAGE_ROOT::toString);
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @MockitoBean JwtDecoder jwtDecoder;
    @MockitoBean KeycloakAdminService keycloakAdminService;

    private final String adminSub = "admin-" + UUID.randomUUID();
    private final RequestPostProcessor admin = user(adminSub, "ADMIN", "Amina");
    private final RequestPostProcessor teacher = user("teacher-" + UUID.randomUUID(), "TEACHER", "Youssef");
    private final RequestPostProcessor otherTeacher = user("teacher2-" + UUID.randomUUID(), "TEACHER", "Karim");
    private final RequestPostProcessor student = user("student-" + UUID.randomUUID(), "STUDENT", "Sara");
    private final RequestPostProcessor outsider = user("outsider-" + UUID.randomUUID(), "STUDENT", "Omar");

    private static RequestPostProcessor user(String sub, String role, String firstName) {
        return jwt().jwt(j -> j.subject(sub)
                        .claim("email", sub + "@test.local")
                        .claim("given_name", firstName)
                        .claim("family_name", "Test"))
                .authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }

    private JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    private ResultActions postJson(String url, RequestPostProcessor who, String content, Object... vars) throws Exception {
        return mvc.perform(post(url, vars).with(who).contentType(MediaType.APPLICATION_JSON).content(content));
    }

    private ResultActions putJson(String url, RequestPostProcessor who, String content, Object... vars) throws Exception {
        return mvc.perform(put(url, vars).with(who).contentType(MediaType.APPLICATION_JSON).content(content));
    }

    private ResultActions patchJson(String url, RequestPostProcessor who, String content, Object... vars) throws Exception {
        return mvc.perform(patch(url, vars).with(who).contentType(MediaType.APPLICATION_JSON).content(content));
    }

    @Test
    void firstRequestCreatesStudentProfileFromToken() throws Exception {
        mvc.perform(get("/api/me").with(student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("STUDENT"))
                .andExpect(jsonPath("$.firstName").value("Sara"));
    }

    @Test
    void curriculumContentEnrollmentAndProgressLifecycle() throws Exception {
        long teacherId = body(mvc.perform(get("/api/me").with(teacher)).andExpect(status().isOk())).get("id").asLong();
        mvc.perform(get("/api/me").with(otherTeacher)).andExpect(status().isOk());

        // ---- structure: admin only
        postJson("/api/admin/curricula", teacher, curriculumJson("Hack")).andExpect(status().isForbidden());
        long curriculumId = body(postJson("/api/admin/curricula", admin, curriculumJson("Trigonometry"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.slug").value("trigonometry"))).get("id").asLong();
        long categoryId = body(postJson("/api/admin/curricula/{id}/categories", admin, "{\"name\":\"Angles\"}", curriculumId)
                .andExpect(status().isCreated())).get("id").asLong();
        long chapterId = body(postJson("/api/admin/categories/{id}/chapters", admin, "{\"title\":\"Measuring angles\"}", categoryId)
                .andExpect(status().isCreated())).get("id").asLong();
        long lesson1 = body(postJson("/api/admin/chapters/{id}/lessons", admin, lessonJson("Degrees and radians"), chapterId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.position").value(1))).get("id").asLong();
        long lesson2 = body(postJson("/api/admin/chapters/{id}/lessons", admin, lessonJson("The unit circle"), chapterId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.position").value(2))).get("id").asLong();
        postJson("/api/admin/chapters/{id}/lessons", teacher, lessonJson("Teacher lesson"), chapterId)
                .andExpect(status().isForbidden());

        // reorder: every id exactly once
        putJson("/api/admin/chapters/{id}/lessons/order", admin, "{\"ids\":[" + lesson2 + "," + lesson1 + "]}", chapterId)
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/admin/curricula/{id}", curriculumId).with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].chapters[0].lessons[0].id").value(lesson2));
        putJson("/api/admin/chapters/{id}/lessons/order", admin, "{\"ids\":[" + lesson1 + "]}", chapterId)
                .andExpect(status().isBadRequest());
        putJson("/api/admin/chapters/{id}/lessons/order", admin, "{\"ids\":[" + lesson1 + "," + lesson2 + "]}", chapterId)
                .andExpect(status().isNoContent());

        // ---- assignment: only the assigned teacher edits
        mvc.perform(get("/api/teacher/lessons/{id}", lesson1).with(teacher)).andExpect(status().isForbidden());
        putJson("/api/admin/lessons/{id}/teacher", admin, "{\"teacherId\":" + teacherId + "}", lesson1)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.teacher.id").value(teacherId));
        putJson("/api/admin/lessons/{id}/teacher", admin, "{\"teacherId\":" + teacherId + "}", lesson2)
                .andExpect(status().isOk());
        mvc.perform(get("/api/teacher/lessons").with(teacher))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
        mvc.perform(get("/api/teacher/lessons/{id}", lesson1).with(otherTeacher)).andExpect(status().isForbidden());
        putJson("/api/teacher/lessons/{id}/draft", otherTeacher, draftJson("stolen"), lesson1).andExpect(status().isForbidden());

        // ---- content v1: draft, file, submit (approval required by default)
        putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson("Version one: $\\\\pi$ rad = 180°"), lesson1)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.working.status").value("DRAFT"))
                .andExpect(jsonPath("$.working.version").value(1))
                .andExpect(jsonPath("$.approvalRequired").value(true));
        MockMultipartFile pdf = new MockMultipartFile("file", "angles.pdf", "application/pdf", "%PDF-1.4 test".getBytes());
        long resourceId = body(mvc.perform(multipart("/api/teacher/lessons/{id}/resources", lesson1).file(pdf)
                        .param("title", "Angles handout").with(teacher))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.type").value("PDF"))).get("id").asLong();
        MockMultipartFile exe = new MockMultipartFile("file", "virus.exe", "application/x-msdownload", new byte[]{1, 2});
        mvc.perform(multipart("/api/teacher/lessons/{id}/resources", lesson1).file(exe).with(teacher))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/teacher/lessons/{id}/submit", lesson1).with(teacher))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.working.status").value("PENDING"));
        putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson("edit while pending"), lesson1)
                .andExpect(status().isConflict());

        // ---- publish the curriculum, enrollment needs admin approval
        patchJson("/api/admin/curricula/{id}/status", admin, "{\"status\":\"PUBLISHED\"}", curriculumId)
                .andExpect(status().isOk());
        mvc.perform(get("/api/public/curricula/{id}", curriculumId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories[0].chapters[0].lessons.length()").value(2));
        long enrollmentId = body(postJson("/api/enrollments", student, "{\"curriculumId\":" + curriculumId + "}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))).get("id").asLong();
        postJson("/api/enrollments", student, "{\"curriculumId\":" + curriculumId + "}").andExpect(status().isConflict());
        mvc.perform(get("/api/learning/lessons/{id}", lesson1).with(student)).andExpect(status().isForbidden());
        patchJson("/api/admin/enrollments/{id}/status", student, "{\"status\":\"ACTIVE\"}", enrollmentId)
                .andExpect(status().isForbidden());
        patchJson("/api/admin/enrollments/{id}/status", admin, "{\"status\":\"ACTIVE\"}", enrollmentId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        // enrolled, but nothing published yet
        mvc.perform(get("/api/learning/lessons/{id}", lesson1).with(student)).andExpect(status().isNotFound());
        mvc.perform(get("/api/resources/{id}/access-url", resourceId).with(student)).andExpect(status().isNotFound());

        // ---- admin approves v1
        JsonNode queue = body(mvc.perform(get("/api/admin/reviews").with(admin)).andExpect(status().isOk()));
        long contentV1 = -1;
        for (JsonNode item : queue) {
            if ("CONTENT".equals(item.get("kind").asText()) && item.get("lesson").get("lessonId").asLong() == lesson1) {
                contentV1 = item.get("id").asLong();
            }
        }
        assertThat(contentV1).isPositive();
        mvc.perform(post("/api/admin/contents/{id}/approve", contentV1).with(teacher)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/contents/{id}/approve", contentV1).with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        JsonNode view = body(mvc.perform(get("/api/learning/lessons/{id}", lesson1).with(student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.resources.length()").value(1)));
        assertThat(view.get("bodyMarkdown").asText()).startsWith("Version one");
        long publishedResourceId = view.get("resources").get(0).get("id").asLong();
        String signedUrl = body(mvc.perform(get("/api/resources/{id}/access-url", publishedResourceId).with(student))
                .andExpect(status().isOk())).get("url").asText();
        mvc.perform(get(URI.create(signedUrl))).andExpect(status().isOk());
        mvc.perform(get(URI.create(signedUrl.replace("sig=", "sig=x")))).andExpect(status().isForbidden());
        mvc.perform(get("/api/learning/lessons/{id}", lesson1).with(outsider)).andExpect(status().isForbidden());

        // ---- v2: students keep seeing v1 until v2 is published; rejection sends it back
        putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson("Version two"), lesson1)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.working.version").value(2))
                .andExpect(jsonPath("$.working.resources.length()").value(1))
                .andExpect(jsonPath("$.published.version").value(1));
        mvc.perform(post("/api/teacher/lessons/{id}/submit", lesson1).with(teacher)).andExpect(status().isOk());
        long contentV2 = body(mvc.perform(get("/api/teacher/lessons/{id}", lesson1).with(teacher))).get("working").get("id").asLong();
        postJson("/api/admin/contents/{id}/reject", admin, "{\"comment\":\"Add a worked example\"}", contentV2)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
        mvc.perform(get("/api/learning/lessons/{id}", lesson1).with(student))
                .andExpect(jsonPath("$.version").value(1));

        // ---- direct publication when approval is disabled
        putJson("/api/admin/settings/{key}", admin, "{\"value\":\"false\"}", "content.approval-required")
                .andExpect(status().isOk());
        try {
            putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson("Version two, with an example"), lesson1)
                    .andExpect(jsonPath("$.working.status").value("DRAFT"));
            mvc.perform(post("/api/teacher/lessons/{id}/submit", lesson1).with(teacher))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.published.version").value(2))
                    .andExpect(jsonPath("$.working").isEmpty());
            putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson("The unit circle"), lesson2).andExpect(status().isOk());
            mvc.perform(post("/api/teacher/lessons/{id}/submit", lesson2).with(teacher))
                    .andExpect(jsonPath("$.published.version").value(1));
        } finally {
            putJson("/api/admin/settings/{key}", admin, "{\"value\":\"true\"}", "content.approval-required");
        }
        assertThat(body(mvc.perform(get("/api/learning/lessons/{id}", lesson1).with(student))).get("bodyMarkdown").asText())
                .isEqualTo("Version two, with an example");

        // ---- progress → completion
        mvc.perform(get("/api/learning/curricula/{id}", curriculumId).with(student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalLessons").value(2))
                .andExpect(jsonPath("$.enrollmentStatus").value("ACTIVE"));
        mvc.perform(post("/api/learning/lessons/{id}/complete", lesson1).with(student))
                .andExpect(jsonPath("$.progressPercent").value(50))
                .andExpect(jsonPath("$.curriculumCompleted").value(false));
        mvc.perform(post("/api/learning/lessons/{id}/complete", lesson2).with(student))
                .andExpect(jsonPath("$.progressPercent").value(100))
                .andExpect(jsonPath("$.curriculumCompleted").value(true));

        // deactivated lessons disappear for students
        patchJson("/api/admin/lessons/{id}/active", admin, "{\"active\":false}", lesson2).andExpect(status().isNoContent());
        mvc.perform(get("/api/learning/lessons/{id}", lesson2).with(student)).andExpect(status().isNotFound());

        // ---- audit trail and stats
        mvc.perform(get("/api/admin/audit").param("entityType", "Lesson").param("entityId", String.valueOf(lesson1)).with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.action == 'TEACHER_ASSIGNED')]").exists());
        mvc.perform(get("/api/admin/audit").with(teacher)).andExpect(status().isForbidden());
        JsonNode stats = body(mvc.perform(get("/api/admin/stats").with(admin)).andExpect(status().isOk()));
        assertThat(stats.get("completedEnrollments").asLong()).isGreaterThanOrEqualTo(1);
    }

    @Test
    void exercisesAndQuizzesAreReviewedGradedAndCorrected() throws Exception {
        long teacherId = body(mvc.perform(get("/api/me").with(teacher))).get("id").asLong();
        long curriculumId = body(postJson("/api/admin/curricula", admin, curriculumJson("Functions " + UUID.randomUUID())))
                .get("id").asLong();
        long categoryId = body(postJson("/api/admin/curricula/{id}/categories", admin, "{\"name\":\"Algebra\"}", curriculumId))
                .get("id").asLong();
        long chapterId = body(postJson("/api/admin/categories/{id}/chapters", admin, "{\"title\":\"Polynomials\"}", categoryId))
                .get("id").asLong();
        long lessonId = body(postJson("/api/admin/chapters/{id}/lessons", admin, lessonJson("Expanding"), chapterId))
                .get("id").asLong();
        putJson("/api/admin/lessons/{id}/teacher", admin, "{\"teacherId\":" + teacherId + "}", lessonId).andExpect(status().isOk());
        putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson("Expanding brackets"), lessonId).andExpect(status().isOk());
        mvc.perform(post("/api/teacher/lessons/{id}/submit", lessonId).with(teacher)).andExpect(status().isOk());
        long contentId = body(mvc.perform(get("/api/teacher/lessons/{id}", lessonId).with(teacher))).get("working").get("id").asLong();
        mvc.perform(post("/api/admin/contents/{id}/approve", contentId).with(admin)).andExpect(status().isOk());
        patchJson("/api/admin/curricula/{id}/status", admin, "{\"status\":\"PUBLISHED\"}", curriculumId).andExpect(status().isOk());
        long enrollmentId = body(postJson("/api/enrollments", student, "{\"curriculumId\":" + curriculumId + "}")).get("id").asLong();
        patchJson("/api/admin/enrollments/{id}/status", admin, "{\"status\":\"ACTIVE\"}", enrollmentId).andExpect(status().isOk());

        // ---- exercise: invalid questions rejected, then MCQ + numeric + expression + text
        postJson("/api/teacher/lessons/{id}/exercises", teacher, """
                {"title":"Bad","difficulty":"EASY","questions":[{"type":"NUMERIC","prompt":"?","points":1}]}
                """, lessonId).andExpect(status().isBadRequest());
        postJson("/api/teacher/lessons/{id}/exercises", otherTeacher, exerciseJson(), lessonId).andExpect(status().isForbidden());
        JsonNode exercise = body(postJson("/api/teacher/lessons/{id}/exercises", teacher, exerciseJson(), lessonId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.questions.length()").value(4)));
        long exerciseId = exercise.get("id").asLong();
        mvc.perform(get("/api/learning/exercises/{id}", exerciseId).with(student)).andExpect(status().isNotFound());
        mvc.perform(post("/api/teacher/exercises/{id}/submit", exerciseId).with(teacher))
                .andExpect(jsonPath("$.status").value("PENDING"));
        mvc.perform(post("/api/admin/exercises/{id}/approve", exerciseId).with(admin))
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        JsonNode studentView = body(mvc.perform(get("/api/learning/exercises/{id}", exerciseId).with(student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions[0].options[0].correct").doesNotExist()));
        JsonNode qs = studentView.get("questions");
        long mcq = qs.get(0).get("id").asLong();
        long correctOption = exercise.get("questions").get(0).get("options").get(1).get("id").asLong();
        String answers = """
                {"answers":[
                  {"questionId":%d,"selectedOptionIds":[%d]},
                  {"questionId":%d,"numeric":12},
                  {"questionId":%d,"text":"x^2 + 2x + 1"},
                  {"questionId":%d,"text":"Because a square is never negative."}]}
                """.formatted(mcq, correctOption, qs.get(1).get("id").asLong(), qs.get(2).get("id").asLong(),
                qs.get(3).get("id").asLong());
        JsonNode result = body(postJson("/api/learning/exercises/{id}/attempts", student, answers, exerciseId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.score").value(3.0))
                .andExpect(jsonPath("$.answers[3].awaitingCorrection").value(true)));
        long attemptId = result.get("id").asLong();
        // mastery: an exercise waiting for correction does not count, even after the lesson is read
        mvc.perform(post("/api/learning/lessons/{id}/complete", lessonId).with(student))
                .andExpect(jsonPath("$.lessonMastered").value(false))
                .andExpect(jsonPath("$.progressPercent").value(0));
        mvc.perform(get("/api/learning/lessons/{id}", lessonId).with(student))
                .andExpect(jsonPath("$.read").value(true))
                .andExpect(jsonPath("$.mastered").value(false))
                .andExpect(jsonPath("$.assessments").value(1))
                .andExpect(jsonPath("$.passedAssessments").value(0));

        // exercise with attempts is locked
        putJson("/api/teacher/exercises/{id}", teacher, exerciseJson(), exerciseId).andExpect(status().isConflict());

        // teacher corrects the TEXT answer → GRADED
        mvc.perform(get("/api/teacher/corrections").with(teacher))
                .andExpect(jsonPath("$.content[?(@.attemptId == " + attemptId + ")]").exists());
        putJson("/api/teacher/exercise-attempts/{id}/questions/{q}/correction", teacher, "{\"points\":5}",
                attemptId, qs.get(3).get("id").asLong()).andExpect(status().isBadRequest());
        putJson("/api/teacher/exercise-attempts/{id}/questions/{q}/correction", teacher, "{\"points\":2,\"comment\":\"Good\"}",
                attemptId, qs.get(3).get("id").asLong())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("GRADED"))
                .andExpect(jsonPath("$.score").value(5.0));
        // graded at 5/5 → the lesson (its only one) is mastered and the curriculum completed
        mvc.perform(get("/api/learning/curricula/{id}", curriculumId).with(student))
                .andExpect(jsonPath("$.progressPercent").value(100))
                .andExpect(jsonPath("$.outline.categories[0].chapters[0].lessons[0].state").value("MASTERED"));

        // ---- quiz: no TEXT allowed, one attempt, answers hidden until the last attempt
        postJson("/api/teacher/lessons/{id}/quizzes", teacher, quizJson("TEXT", 1), lessonId).andExpect(status().isBadRequest());
        long quizId = body(postJson("/api/teacher/lessons/{id}/quizzes", teacher, quizJson("NUMERIC", 2), lessonId)
                .andExpect(status().isCreated())).get("id").asLong();
        putJson("/api/admin/settings/{key}", admin, "{\"value\":\"false\"}", "content.approval-required");
        try {
            mvc.perform(post("/api/teacher/quizzes/{id}/submit", quizId).with(teacher))
                    .andExpect(jsonPath("$.status").value("PUBLISHED"));
        } finally {
            putJson("/api/admin/settings/{key}", admin, "{\"value\":\"true\"}", "content.approval-required");
        }
        mvc.perform(get("/api/learning/lessons/{id}", lessonId).with(student))
                .andExpect(jsonPath("$.exercises.length()").value(1))
                .andExpect(jsonPath("$.quizzes[0].attemptsUsed").value(0));
        // a newly published quiz has to be passed too
        mvc.perform(get("/api/learning/lessons/{id}", lessonId).with(student))
                .andExpect(jsonPath("$.mastered").value(false))
                .andExpect(jsonPath("$.assessments").value(2))
                .andExpect(jsonPath("$.passedAssessments").value(1));

        JsonNode started = body(mvc.perform(post("/api/learning/quizzes/{id}/attempts", quizId).with(student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attemptNumber").value(1))
                .andExpect(jsonPath("$.deadlineAt").exists()));
        long quizAttempt = started.get("attemptId").asLong();
        long quizQuestion = started.get("questions").get(0).get("id").asLong();
        // resuming returns the same attempt
        mvc.perform(post("/api/learning/quizzes/{id}/attempts", quizId).with(student))
                .andExpect(jsonPath("$.attemptId").value(quizAttempt));
        postJson("/api/learning/quiz-attempts/{id}/submit", student,
                "{\"answers\":[{\"questionId\":" + quizQuestion + ",\"numeric\":7}]}", quizAttempt)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.scorePct").value(0))
                .andExpect(jsonPath("$.passed").value(false))
                .andExpect(jsonPath("$.answersVisible").value(false))
                .andExpect(jsonPath("$.answers[0].expectedAnswer").doesNotExist());
        postJson("/api/learning/quiz-attempts/{id}/submit", student, "{\"answers\":[]}", quizAttempt)
                .andExpect(status().isConflict());

        JsonNode second = body(mvc.perform(post("/api/learning/quizzes/{id}/attempts", quizId).with(student)));
        postJson("/api/learning/quiz-attempts/{id}/submit", student,
                "{\"answers\":[{\"questionId\":" + quizQuestion + ",\"numeric\":6}]}", second.get("attemptId").asLong())
                .andExpect(jsonPath("$.scorePct").value(100))
                .andExpect(jsonPath("$.passed").value(true))
                .andExpect(jsonPath("$.answersVisible").value(true))
                .andExpect(jsonPath("$.answers[0].expectedAnswer").value("6"));
        mvc.perform(get("/api/learning/lessons/{id}", lessonId).with(student))
                .andExpect(jsonPath("$.mastered").value(true))
                .andExpect(jsonPath("$.passedAssessments").value(2));

        // ---- statistics for the teacher: first attempt of each student, question by question
        mvc.perform(get("/api/teacher/quizzes/{id}/stats", quizId).with(teacher))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.students").value(1))
                .andExpect(jsonPath("$.attempts").value(2))
                .andExpect(jsonPath("$.averageFirstPct").value(0))
                .andExpect(jsonPath("$.passedStudents").value(1))
                .andExpect(jsonPath("$.questions[0].answered").value(1))
                .andExpect(jsonPath("$.questions[0].correct").value(0))
                .andExpect(jsonPath("$.questions[0].successPct").value(0));
        mvc.perform(get("/api/teacher/exercises/{id}/stats", exerciseId).with(teacher))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.students").value(1))
                .andExpect(jsonPath("$.averageFirstPct").value(100))
                .andExpect(jsonPath("$.questions[0].options[1].correct").value(true))
                .andExpect(jsonPath("$.questions[0].options[1].chosen").value(1))
                .andExpect(jsonPath("$.questions[0].options[0].chosen").value(0))
                .andExpect(jsonPath("$.questions[3].correct").value(1))
                .andExpect(jsonPath("$.questions[3].awaitingCorrection").value(0));
        mvc.perform(get("/api/teacher/quizzes/{id}/stats", quizId).with(otherTeacher)).andExpect(status().isForbidden());
        mvc.perform(get("/api/teacher/quizzes/{id}/stats", quizId).with(student)).andExpect(status().isForbidden());
        mvc.perform(post("/api/learning/quizzes/{id}/attempts", quizId).with(student)).andExpect(status().isBadRequest());

        mvc.perform(get("/api/learning/results").with(student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));
        mvc.perform(get("/api/student/dashboard").with(student))
                .andExpect(jsonPath("$.quizzesTaken").value(2))
                .andExpect(jsonPath("$.exercisesAttempted").value(1));
    }

    @Test
    void pastExamsArePublishedAfterReviewAndProtectedByEnrollment() throws Exception {
        long teacherId = body(mvc.perform(get("/api/me").with(teacher))).get("id").asLong();
        mvc.perform(get("/api/me").with(otherTeacher)).andExpect(status().isOk());
        long curriculumId = body(postJson("/api/admin/curricula", admin, curriculumJson("Bac Éco " + UUID.randomUUID())))
                .get("id").asLong();
        // a stream must exist at the chosen level
        postJson("/api/admin/curricula", admin, """
                {"title":"Wrong","description":"x","level":"COMMON_CORE","stream":"SCIENCES_ECONOMIQUES"}
                """).andExpect(status().isBadRequest());
        long categoryId = body(postJson("/api/admin/curricula/{id}/categories", admin, "{\"name\":\"Analyse\"}", curriculumId))
                .get("id").asLong();
        long chapterId = body(postJson("/api/admin/categories/{id}/chapters", admin, "{\"title\":\"Limites\"}", categoryId))
                .get("id").asLong();
        long lessonId = body(postJson("/api/admin/chapters/{id}/lessons", admin, lessonJson("Limites usuelles"), chapterId))
                .get("id").asLong();
        putJson("/api/admin/lessons/{id}/teacher", admin, "{\"teacherId\":" + teacherId + "}", lessonId).andExpect(status().isOk());
        patchJson("/api/admin/curricula/{id}/status", admin, "{\"status\":\"PUBLISHED\"}", curriculumId).andExpect(status().isOk());
        mvc.perform(get("/api/public/curricula").param("level", "SECOND_BAC").param("stream", "SCIENCES_ECONOMIQUES"))
                .andExpect(jsonPath("$.content[?(@.id == " + curriculumId + ")]").exists());

        // only teachers of the curriculum add exams
        String exam = "{\"kind\":\"NATIONAL\",\"year\":2023,\"session\":\"NORMAL\"}";
        postJson("/api/teacher/curricula/{id}/exams", otherTeacher, exam, curriculumId).andExpect(status().isForbidden());
        long examId = body(postJson("/api/teacher/curricula/{id}/exams", teacher, exam, curriculumId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Examen national 2023 – session normale"))
                .andExpect(jsonPath("$.status").value("DRAFT"))).get("id").asLong();
        mvc.perform(post("/api/teacher/exams/{id}/submit", examId).with(teacher)).andExpect(status().isBadRequest());
        MockMultipartFile paper = new MockMultipartFile("file", "sujet-2023.pdf", "application/pdf", "%PDF-1.4 sujet".getBytes());
        mvc.perform(multipart("/api/teacher/exams/{id}/subject", examId).file(paper).with(teacher))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.subjectFilename").value("sujet-2023.pdf"));
        mvc.perform(post("/api/teacher/exams/{id}/submit", examId).with(teacher))
                .andExpect(jsonPath("$.status").value("PENDING"));
        mvc.perform(get("/api/public/curricula/{id}/exams", curriculumId)).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(post("/api/admin/exams/{id}/approve", examId).with(admin))
                .andExpect(jsonPath("$.status").value("PUBLISHED"));
        mvc.perform(get("/api/public/curricula/{id}/exams", curriculumId))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].hasSubject").value(true))
                .andExpect(jsonPath("$[0].hasSolution").value(false));

        // files need an approved enrollment
        mvc.perform(get("/api/learning/exams/{id}/subject-url", examId).with(student)).andExpect(status().isForbidden());
        long enrollmentId = body(postJson("/api/enrollments", student, "{\"curriculumId\":" + curriculumId + "}")).get("id").asLong();
        patchJson("/api/admin/enrollments/{id}/status", admin, "{\"status\":\"ACTIVE\"}", enrollmentId).andExpect(status().isOk());
        String url = body(mvc.perform(get("/api/learning/exams/{id}/subject-url", examId).with(student))
                .andExpect(status().isOk())).get("url").asText();
        mvc.perform(get(URI.create(url))).andExpect(status().isOk());
        mvc.perform(get("/api/learning/exams/{id}/solution-url", examId).with(student)).andExpect(status().isNotFound());

        // ---- exercises tagged by chapter (any change sends the exam back to review)
        mvc.perform(get("/api/teacher/curricula/{id}/chapters", curriculumId).with(otherTeacher)).andExpect(status().isForbidden());
        mvc.perform(get("/api/teacher/curricula/{id}/chapters", curriculumId).with(teacher))
                .andExpect(jsonPath("$[0].id").value(chapterId))
                .andExpect(jsonPath("$[0].categoryName").value("Analyse"));
        putJson("/api/teacher/exams/{id}", teacher,
                "{\"kind\":\"NATIONAL\",\"year\":2023,\"session\":\"NORMAL\",\"durationMinutes\":180}", examId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.durationMinutes").value(180))
                .andExpect(jsonPath("$.status").value("DRAFT"));
        putJson("/api/teacher/exams/{id}/exercises", teacher,
                "{\"exercises\":[{\"title\":\"Exercice 1\",\"chapterId\":999999,\"points\":3}]}", examId)
                .andExpect(status().isBadRequest());
        JsonNode withExercises = body(putJson("/api/teacher/exams/{id}/exercises", teacher, """
                {"exercises":[
                  {"title":"Exercice 1","chapterId":%d,"points":3,"statement":"Calculer la limite.","solution":"La limite vaut 2."},
                  {"title":"Problème","points":8}]}
                """.formatted(chapterId), examId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exercises.length()").value(2))
                .andExpect(jsonPath("$.exercises[0].chapterTitle").value("Limites"))
                .andExpect(jsonPath("$.exercises[1].position").value(2)));
        long exercise1 = withExercises.get("exercises").get(0).get("id").asLong();
        mvc.perform(post("/api/teacher/exams/{id}/submit", examId).with(teacher)).andExpect(jsonPath("$.status").value("PENDING"));
        mvc.perform(post("/api/admin/exams/{id}/approve", examId).with(admin)).andExpect(jsonPath("$.status").value("PUBLISHED"));
        mvc.perform(get("/api/public/curricula/{id}/exams", curriculumId))
                .andExpect(jsonPath("$[0].exerciseCount").value(2))
                .andExpect(jsonPath("$[0].durationMinutes").value(180));

        // revision by chapter: enrolled students only, solutions included
        mvc.perform(get("/api/learning/exams/{id}", examId).with(outsider)).andExpect(status().isForbidden());
        mvc.perform(get("/api/learning/curricula/{id}/exam-exercises", curriculumId).with(outsider)).andExpect(status().isForbidden());
        mvc.perform(get("/api/learning/curricula/{id}/exam-exercises", curriculumId).with(student))
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].examTitle").value("Examen national 2023 – session normale"))
                .andExpect(jsonPath("$[0].exercise.chapterId").value(chapterId))
                .andExpect(jsonPath("$[0].exercise.solution").value("La limite vaut 2."));

        // ---- timed mock exam: the solution is hidden until the student hands the paper in
        mvc.perform(post("/api/learning/exams/{id}/sessions", examId).with(teacher)).andExpect(status().isForbidden());
        JsonNode running = body(mvc.perform(post("/api/learning/exams/{id}/sessions", examId).with(student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.solutionsVisible").value(false))
                .andExpect(jsonPath("$.current.open").value(true))
                .andExpect(jsonPath("$.current.deadlineAt").exists())
                .andExpect(jsonPath("$.exercises[0].statement").value("Calculer la limite."))
                .andExpect(jsonPath("$.exercises[0].hasSolution").value(true))
                .andExpect(jsonPath("$.exercises[0].solution").doesNotExist()));
        long sessionId = running.get("current").get("id").asLong();
        mvc.perform(post("/api/learning/exams/{id}/sessions", examId).with(student))
                .andExpect(jsonPath("$.current.id").value(sessionId));
        mvc.perform(get("/api/learning/exams/{id}/solution-url", examId).with(student)).andExpect(status().isConflict());
        mvc.perform(get("/api/learning/exams/{id}/subject-url", examId).with(student)).andExpect(status().isOk());
        mvc.perform(get("/api/learning/curricula/{id}/exam-exercises", curriculumId).with(student))
                .andExpect(jsonPath("$[0].exercise.solution").doesNotExist());
        putJson("/api/learning/exam-sessions/{id}/scores", student, "{\"scores\":{\"" + exercise1 + "\":2}}", sessionId)
                .andExpect(status().isConflict());
        mvc.perform(post("/api/learning/exam-sessions/{id}/finish", sessionId).with(outsider)).andExpect(status().isForbidden());
        mvc.perform(post("/api/learning/exam-sessions/{id}/finish", sessionId).with(student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.solutionsVisible").value(true))
                .andExpect(jsonPath("$.current").doesNotExist())
                .andExpect(jsonPath("$.history.length()").value(1))
                .andExpect(jsonPath("$.history[0].endedAt").exists())
                .andExpect(jsonPath("$.exercises[0].solution").value("La limite vaut 2."));
        // self-assessment against the marking scheme
        putJson("/api/learning/exam-sessions/{id}/scores", student, "{\"scores\":{\"" + exercise1 + "\":5}}", sessionId)
                .andExpect(status().isBadRequest());
        putJson("/api/learning/exam-sessions/{id}/scores", student, "{\"scores\":{\"" + exercise1 + "\":2.5}}", sessionId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.history[0].score").value(2.5))
                .andExpect(jsonPath("$.history[0].maxScore").value(11.0))
                .andExpect(jsonPath("$.history[0].scores." + exercise1).value(2.5));
        mvc.perform(get("/api/learning/exams/{id}/solution-url", examId).with(student)).andExpect(status().isNotFound());
    }

    @Test
    void hintsErrorNotebookAndLessonQuestions() throws Exception {
        long teacherId = body(mvc.perform(get("/api/me").with(teacher))).get("id").asLong();
        mvc.perform(get("/api/me").with(otherTeacher)).andExpect(status().isOk());
        long curriculumId = body(postJson("/api/admin/curricula", admin, curriculumJson("Signs " + UUID.randomUUID())))
                .get("id").asLong();
        long categoryId = body(postJson("/api/admin/curricula/{id}/categories", admin, "{\"name\":\"Numbers\"}", curriculumId))
                .get("id").asLong();
        long chapterId = body(postJson("/api/admin/categories/{id}/chapters", admin, "{\"title\":\"Sums\"}", categoryId))
                .get("id").asLong();
        long lessonId = body(postJson("/api/admin/chapters/{id}/lessons", admin, lessonJson("Adding"), chapterId))
                .get("id").asLong();
        putJson("/api/admin/lessons/{id}/teacher", admin, "{\"teacherId\":" + teacherId + "}", lessonId).andExpect(status().isOk());
        putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson("Adding numbers"), lessonId).andExpect(status().isOk());
        mvc.perform(post("/api/teacher/lessons/{id}/submit", lessonId).with(teacher)).andExpect(status().isOk());
        long contentId = body(mvc.perform(get("/api/teacher/lessons/{id}", lessonId).with(teacher))).get("working").get("id").asLong();
        mvc.perform(post("/api/admin/contents/{id}/approve", contentId).with(admin)).andExpect(status().isOk());
        patchJson("/api/admin/curricula/{id}/status", admin, "{\"status\":\"PUBLISHED\"}", curriculumId).andExpect(status().isOk());
        long enrollmentId = body(postJson("/api/enrollments", student, "{\"curriculumId\":" + curriculumId + "}")).get("id").asLong();
        patchJson("/api/admin/enrollments/{id}/status", admin, "{\"status\":\"ACTIVE\"}", enrollmentId).andExpect(status().isOk());

        // ---- hint: written by the teacher, shown to the student before answering
        JsonNode exercise = body(postJson("/api/teacher/lessons/{id}/exercises", teacher, """
                {"title":"Sums","difficulty":"EASY","questions":[
                  {"type":"MULTIPLE_CHOICE","prompt":"$2 + 2$ = ?","points":1,"hint":"Count on your fingers.",
                   "options":[{"label":"3","correct":false},{"label":"4","correct":true}]},
                  {"type":"NUMERIC","prompt":"$3 + 4$ = ?","points":1,"expectedNumeric":7}]}
                """, lessonId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.questions[0].hint").value("Count on your fingers.")));
        long exerciseId = exercise.get("id").asLong();
        mvc.perform(post("/api/teacher/exercises/{id}/submit", exerciseId).with(teacher)).andExpect(status().isOk());
        mvc.perform(post("/api/admin/exercises/{id}/approve", exerciseId).with(admin)).andExpect(status().isOk());
        JsonNode qs = body(mvc.perform(get("/api/learning/exercises/{id}", exerciseId).with(student))
                .andExpect(jsonPath("$.questions[0].hint").value("Count on your fingers."))
                .andExpect(jsonPath("$.questions[1].hint").doesNotExist())).get("questions");
        long mcq = qs.get(0).get("id").asLong();
        long numeric = qs.get(1).get("id").asLong();
        long wrongOption = exercise.get("questions").get(0).get("options").get(0).get("id").asLong();
        long rightOption = exercise.get("questions").get(0).get("options").get(1).get("id").asLong();

        // ---- error notebook: wrong answers of the latest attempt; gone once the exercise is redone correctly
        mvc.perform(get("/api/student/mistakes").with(student)).andExpect(jsonPath("$.length()").value(0));
        String attempt = "{\"answers\":[{\"questionId\":%d,\"selectedOptionIds\":[%d]},{\"questionId\":%d,\"numeric\":7}]}";
        postJson("/api/learning/exercises/{id}/attempts", student, attempt.formatted(mcq, wrongOption, numeric), exerciseId)
                .andExpect(jsonPath("$.status").value("GRADED"))
                .andExpect(jsonPath("$.score").value(1.0));
        mvc.perform(get("/api/student/mistakes").with(student))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].exerciseId").value(exerciseId))
                .andExpect(jsonPath("$[0].lessonId").value(lessonId))
                .andExpect(jsonPath("$[0].due").value(false))
                .andExpect(jsonPath("$[0].hint").value("Count on your fingers."))
                .andExpect(jsonPath("$[0].answer.questionId").value(mcq))
                .andExpect(jsonPath("$[0].answer.correct").value(false))
                .andExpect(jsonPath("$[0].answer.expectedAnswer").value("4"));
        mvc.perform(get("/api/student/dashboard").with(student)).andExpect(jsonPath("$.mistakesToReview").value(0));
        mvc.perform(get("/api/student/mistakes").with(teacher)).andExpect(status().isForbidden());
        postJson("/api/learning/exercises/{id}/attempts", student, attempt.formatted(mcq, rightOption, numeric), exerciseId)
                .andExpect(jsonPath("$.score").value(2.0));
        mvc.perform(get("/api/student/mistakes").with(student)).andExpect(jsonPath("$.length()").value(0));

        // ---- questions under the lesson: students ask, the teacher answers and moderates
        String questionsUrl = "/api/learning/lessons/{id}/questions";
        mvc.perform(get(questionsUrl, lessonId).with(outsider)).andExpect(status().isForbidden());
        postJson(questionsUrl, outsider, "{\"body\":\"Hello\"}", lessonId).andExpect(status().isForbidden());
        postJson(questionsUrl, teacher, "{\"body\":\"Hello\"}", lessonId).andExpect(status().isForbidden());
        postJson(questionsUrl, student, "{\"body\":\"  \"}", lessonId).andExpect(status().isBadRequest());
        long questionId = body(postJson(questionsUrl, student, "{\"body\":\"Why is $2 + 2 = 4$?\"}", lessonId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.mine").value(true))
                .andExpect(jsonPath("$.answered").value(false))).get("id").asLong();
        mvc.perform(get("/api/teacher/questions").with(teacher))
                .andExpect(jsonPath("$[?(@.id == " + questionId + ")].answered").value(false))
                .andExpect(jsonPath("$[?(@.id == " + questionId + ")].lessonTitle").value("Adding"));
        mvc.perform(get("/api/teacher/questions").with(otherTeacher))
                .andExpect(jsonPath("$[?(@.id == " + questionId + ")]").doesNotExist());
        mvc.perform(get("/api/notifications").with(teacher))
                .andExpect(jsonPath("$.content[?(@.title == 'Nouvelle question')]").exists());
        postJson("/api/learning/questions/{id}/answers", otherTeacher, "{\"body\":\"Spam\"}", questionId).andExpect(status().isForbidden());
        long answerId = body(postJson("/api/learning/questions/{id}/answers", teacher, "{\"body\":\"Count two more.\"}", questionId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.answered").value(true))
                .andExpect(jsonPath("$.answers[0].byTeacher").value(true))).get("answers").get(0).get("id").asLong();
        mvc.perform(get(questionsUrl, lessonId).with(student))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].answered").value(true))
                .andExpect(jsonPath("$[0].canDelete").value(true))
                .andExpect(jsonPath("$[0].answers[0].canDelete").value(false));
        mvc.perform(get("/api/notifications").with(student))
                .andExpect(jsonPath("$.content[?(@.title == 'Réponse à votre question')]").exists());
        mvc.perform(delete("/api/learning/answers/{id}", answerId).with(student)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/learning/answers/{id}", answerId).with(teacher)).andExpect(status().isNoContent());
        mvc.perform(get(questionsUrl, lessonId).with(student))
                .andExpect(jsonPath("$[0].answers.length()").value(0))
                .andExpect(jsonPath("$[0].answered").value(false));
        mvc.perform(delete("/api/learning/questions/{id}", questionId).with(student)).andExpect(status().isNoContent());
        mvc.perform(get(questionsUrl, lessonId).with(student)).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void pdfSeriesExamChaptersAndTipsAreValidatedWithTheLesson() throws Exception {
        long teacherId = body(mvc.perform(get("/api/me").with(teacher))).get("id").asLong();
        mvc.perform(get("/api/me").with(otherTeacher)).andExpect(status().isOk());
        long curriculumId = body(postJson("/api/admin/curricula", admin, curriculumJson("Tips " + UUID.randomUUID())))
                .get("id").asLong();
        long categoryId = body(postJson("/api/admin/curricula/{id}/categories", admin, "{\"name\":\"Analysis\"}", curriculumId))
                .get("id").asLong();
        long chapterId = body(postJson("/api/admin/categories/{id}/chapters", admin, "{\"title\":\"Derivatives\"}", categoryId))
                .get("id").asLong();
        long otherChapterId = body(postJson("/api/admin/categories/{id}/chapters", admin, "{\"title\":\"Limits\"}", categoryId))
                .get("id").asLong();
        long lessonId = body(postJson("/api/admin/chapters/{id}/lessons", admin, lessonJson("Rules"), chapterId))
                .get("id").asLong();
        putJson("/api/admin/lessons/{id}/teacher", admin, "{\"teacherId\":" + teacherId + "}", lessonId).andExpect(status().isOk());
        putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson("Derivative rules"), lessonId).andExpect(status().isOk());
        mvc.perform(post("/api/teacher/lessons/{id}/submit", lessonId).with(teacher)).andExpect(status().isOk());
        long v1 = body(mvc.perform(get("/api/teacher/lessons/{id}", lessonId).with(teacher))).get("working").get("id").asLong();
        mvc.perform(post("/api/admin/contents/{id}/approve", v1).with(admin)).andExpect(status().isOk());
        patchJson("/api/admin/curricula/{id}/status", admin, "{\"status\":\"PUBLISHED\"}", curriculumId).andExpect(status().isOk());
        long enrollmentId = body(postJson("/api/enrollments", student, "{\"curriculumId\":" + curriculumId + "}")).get("id").asLong();
        patchJson("/api/admin/enrollments/{id}/status", admin, "{\"status\":\"ACTIVE\"}", enrollmentId).andExpect(status().isOk());

        // ---- the course itself may be a PDF only: an empty draft is refused, a draft with the course PDF is accepted
        long pdfLessonId = body(postJson("/api/admin/chapters/{id}/lessons", admin, lessonJson("PDF course"), chapterId))
                .get("id").asLong();
        putJson("/api/admin/lessons/{id}/teacher", admin, "{\"teacherId\":" + teacherId + "}", pdfLessonId).andExpect(status().isOk());
        putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson(""), pdfLessonId).andExpect(status().isOk());
        mvc.perform(post("/api/teacher/lessons/{id}/submit", pdfLessonId).with(teacher)).andExpect(status().isBadRequest());
        MockMultipartFile course = new MockMultipartFile("file", "cours.pdf", "application/pdf", "%PDF-1.4 cours".getBytes());
        mvc.perform(multipart("/api/teacher/lessons/{id}/resources", pdfLessonId).file(course).with(teacher)).andExpect(status().isCreated());
        mvc.perform(post("/api/teacher/lessons/{id}/submit", pdfLessonId).with(teacher)).andExpect(status().isOk());

        // ---- a series is a statement PDF and an optional solution PDF, in a new draft of the lesson
        MockMultipartFile statement = new MockMultipartFile("statement", "serie-1.pdf", "application/pdf", "%PDF-1.4 serie".getBytes());
        MockMultipartFile solution = new MockMultipartFile("solution", "serie-1-corrige.pdf", "application/pdf", "%PDF-1.4 corrige".getBytes());
        MockMultipartFile notPdf = new MockMultipartFile("statement", "serie.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document", new byte[]{1, 2});
        mvc.perform(multipart("/api/teacher/lessons/{id}/series", lessonId).file(notPdf).param("title", "Series 1").with(teacher))
                .andExpect(status().isBadRequest());
        mvc.perform(multipart("/api/teacher/lessons/{id}/series", lessonId).file(statement).param("title", "Series 1").with(otherTeacher))
                .andExpect(status().isForbidden());
        JsonNode withSeries = body(mvc.perform(multipart("/api/teacher/lessons/{id}/series", lessonId)
                        .file(statement).file(solution).param("title", "Series 1").param("difficulty", "EASY").with(teacher))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.working.version").value(2))
                .andExpect(jsonPath("$.working.series.length()").value(1))
                .andExpect(jsonPath("$.working.series[0].difficulty").value("EASY"))
                .andExpect(jsonPath("$.working.series[0].statement.originalFilename").value("serie-1.pdf"))
                .andExpect(jsonPath("$.working.series[0].solution.originalFilename").value("serie-1-corrige.pdf"))
                // the series files are not listed with the course files
                .andExpect(jsonPath("$.working.resources.length()").value(0)));
        long seriesId = withSeries.get("working").get("series").get(0).get("id").asLong();
        long statementId = withSeries.get("working").get("series").get(0).get("statement").get("id").asLong();

        // ---- an exam paper ticks the chapters it covers (of its own curriculum only)
        String exam = "{\"kind\":\"NATIONAL\",\"year\":2022,\"session\":\"NORMAL\",\"chapterIds\":[%d]}";
        postJson("/api/teacher/curricula/{id}/exams", teacher, exam.formatted(999999), curriculumId).andExpect(status().isBadRequest());
        long examId = body(postJson("/api/teacher/curricula/{id}/exams", teacher, exam.formatted(chapterId), curriculumId)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.chapterIds[0]").value(chapterId))).get("id").asLong();
        long otherExamId = body(postJson("/api/teacher/curricula/{id}/exams", teacher,
                exam.formatted(otherChapterId).replace("2022", "2021"), curriculumId)).get("id").asLong();
        for (long id : new long[]{examId, otherExamId}) {
            MockMultipartFile paper = new MockMultipartFile("file", "sujet.pdf", "application/pdf", "%PDF-1.4 sujet".getBytes());
            mvc.perform(multipart("/api/teacher/exams/{id}/subject", id).file(paper).with(teacher)).andExpect(status().isOk());
            mvc.perform(post("/api/teacher/exams/{id}/submit", id).with(teacher)).andExpect(status().isOk());
            mvc.perform(post("/api/admin/exams/{id}/approve", id).with(admin)).andExpect(status().isOk());
        }

        // two online exercises: one published, one still a draft
        String online = """
                {"title":"%s","difficulty":"EASY","questions":[{"type":"NUMERIC","prompt":"$1 + 1$","points":1,"expectedNumeric":2}]}""";
        long published = body(postJson("/api/teacher/lessons/{id}/exercises", teacher, online.formatted("Online 1"), lessonId)
                .andExpect(status().isCreated())).get("id").asLong();
        mvc.perform(post("/api/teacher/exercises/{id}/submit", published).with(teacher)).andExpect(status().isOk());
        mvc.perform(post("/api/admin/exercises/{id}/approve", published).with(admin)).andExpect(status().isOk());
        long draft = body(postJson("/api/teacher/lessons/{id}/exercises", teacher, online.formatted("Online 2"), lessonId)
                .andExpect(status().isCreated())).get("id").asLong();

        // ---- tips on the course, the series, the exam paper and the online exercises; targets are checked
        String tips = """
                {"tips":[{"targetType":"COURSE","targetId":%d,"body":" Write u, u', v, v' first. "},
                         {"targetType":"SERIES","targetId":%d,"body":"Exercise 3 reuses exercise 1."},
                         {"targetType":"EXAM","targetId":%d,"body":"Read every question first."},
                         {"targetType":"EXERCISE","targetId":%d,"body":"Check the domain."},
                         {"targetType":"EXERCISE","targetId":%d,"body":"Not published yet."}]}"""
                .formatted(published, seriesId, examId, published, draft);
        putJson("/api/teacher/lessons/{id}/tips", teacher, tips, lessonId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.working.version").value(2))
                .andExpect(jsonPath("$.working.tips.length()").value(5))
                .andExpect(jsonPath("$.working.tips[0].targetId").doesNotExist())
                .andExpect(jsonPath("$.working.tips[0].body").value("Write u, u', v, v' first."))
                .andExpect(jsonPath("$.working.tips[1].targetId").value(seriesId))
                .andExpect(jsonPath("$.published.tips.length()").value(0))
                .andExpect(jsonPath("$.exams.length()").value(1))
                .andExpect(jsonPath("$.exams[0].id").value(examId));
        putJson("/api/teacher/lessons/{id}/tips", otherTeacher, tips, lessonId).andExpect(status().isForbidden());
        putJson("/api/teacher/lessons/{id}/tips", student, tips, lessonId).andExpect(status().isForbidden());
        String one = "{\"tips\":[{\"targetType\":\"%s\",\"targetId\":%d,\"body\":\"x\"}]}";
        putJson("/api/teacher/lessons/{id}/tips", teacher, one.formatted("EXAM", otherExamId), lessonId).andExpect(status().isBadRequest());
        putJson("/api/teacher/lessons/{id}/tips", teacher, one.formatted("SERIES", 999999), lessonId).andExpect(status().isBadRequest());
        putJson("/api/teacher/lessons/{id}/tips", teacher, one.formatted("EXERCISE", 999999), lessonId).andExpect(status().isBadRequest());
        putJson("/api/teacher/lessons/{id}/tips", teacher,
                "{\"tips\":[{\"targetType\":\"COURSE\",\"body\":\"  \"}]}", lessonId).andExpect(status().isBadRequest());

        // ---- students see the exam papers of the chapter at once, the draft only once validated
        mvc.perform(get("/api/learning/lessons/{id}", lessonId).with(student))
                .andExpect(jsonPath("$.series.length()").value(0))
                .andExpect(jsonPath("$.tips.length()").value(0))
                .andExpect(jsonPath("$.exams.length()").value(1))
                .andExpect(jsonPath("$.exams[0].id").value(examId));
        mvc.perform(get("/api/resources/{id}/access-url", statementId).with(student)).andExpect(status().isNotFound());
        mvc.perform(post("/api/teacher/lessons/{id}/submit", lessonId).with(teacher)).andExpect(status().isOk());
        long v2 = body(mvc.perform(get("/api/teacher/lessons/{id}", lessonId).with(teacher))).get("working").get("id").asLong();
        mvc.perform(get("/api/admin/contents/{id}", v2).with(admin))
                .andExpect(jsonPath("$.tips.length()").value(5))
                .andExpect(jsonPath("$.series.length()").value(1));
        mvc.perform(post("/api/admin/contents/{id}/approve", v2).with(admin)).andExpect(status().isOk());

        // the tip on the unpublished online exercise stays hidden
        mvc.perform(get("/api/learning/lessons/{id}", lessonId).with(student))
                .andExpect(jsonPath("$.resources.length()").value(0))
                .andExpect(jsonPath("$.series.length()").value(1))
                .andExpect(jsonPath("$.series[0].solution.originalFilename").value("serie-1-corrige.pdf"))
                .andExpect(jsonPath("$.tips.length()").value(4))
                .andExpect(jsonPath("$.tips[1].targetType").value("SERIES"))
                .andExpect(jsonPath("$.tips[2].targetType").value("EXAM"))
                .andExpect(jsonPath("$.tips[3].targetId").value(published));
        mvc.perform(get("/api/resources/{id}/access-url", statementId).with(student)).andExpect(status().isOk());
        mvc.perform(get("/api/resources/{id}/access-url", statementId).with(outsider)).andExpect(status().isForbidden());

        // ---- the next draft copies the series and points the tips at the copies
        JsonNode v3 = body(putJson("/api/teacher/lessons/{id}/draft", teacher, draftJson("Derivative rules, v3"), lessonId)
                .andExpect(jsonPath("$.working.version").value(3))
                .andExpect(jsonPath("$.working.series.length()").value(1))
                .andExpect(jsonPath("$.working.tips.length()").value(5))).get("working");
        long copyId = v3.get("series").get(0).get("id").asLong();
        org.assertj.core.api.Assertions.assertThat(copyId).isNotEqualTo(seriesId);
        org.assertj.core.api.Assertions.assertThat(v3.get("tips").get(1).get("targetId").asLong()).isEqualTo(copyId);

        // deleting the series in the draft removes its tips; the published version keeps its own
        mvc.perform(delete("/api/teacher/series/{id}", copyId).with(otherTeacher)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/teacher/series/{id}", copyId).with(teacher))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.working.series.length()").value(0))
                .andExpect(jsonPath("$.working.tips.length()").value(4))
                .andExpect(jsonPath("$.published.series.length()").value(1));
    }

    @Test
    void roleRequestIsApprovedByAdminThroughKeycloak() throws Exception {
        String sub = "future-teacher-" + UUID.randomUUID();
        RequestPostProcessor applicant = user(sub, "STUDENT", "Nadia");

        long userId = body(postJson("/api/me/role-request", applicant, "{\"role\":\"TEACHER\",\"message\":\"PhD in maths\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roleRequestStatus").value("PENDING"))).get("id").asLong();

        mvc.perform(post("/api/admin/role-requests/{id}/approve", userId).with(applicant))
                .andExpect(status().isForbidden());

        mvc.perform(post("/api/admin/role-requests/{id}/approve", userId).with(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("TEACHER"))
                .andExpect(jsonPath("$.roleRequestStatus").value("APPROVED"));

        org.mockito.Mockito.verify(keycloakAdminService).assignRealmRole(sub, "TEACHER");
    }

    private static String curriculumJson(String title) {
        return """
                {"title":"%s","description":"A complete curriculum on %s.","level":"SECOND_BAC","stream":"SCIENCES_ECONOMIQUES","price":null}
                """.formatted(title, title);
    }

    private static String lessonJson(String title) {
        return """
                {"title":"%s","summary":"Lesson about %s","estimatedMinutes":30}
                """.formatted(title, title);
    }

    private static String exerciseJson() {
        return """
                {"title":"Practice","difficulty":"MEDIUM","questions":[
                  {"type":"MULTIPLE_CHOICE","prompt":"$2 + 2$ = ?","points":1,
                   "options":[{"label":"3","correct":false},{"label":"4","correct":true}]},
                  {"type":"NUMERIC","prompt":"$3 \\\\times 4$ = ?","points":1,"expectedNumeric":12},
                  {"type":"EXPRESSION","prompt":"Expand $(x+1)^2$","points":1,"expectedExpression":"(x+1)^2"},
                  {"type":"TEXT","prompt":"Why is $x^2 \\\\ge 0$?","points":2,"expectedText":"A square is non-negative."}]}
                """;
    }

    private static String quizJson(String type, int maxAttempts) {
        return """
                {"title":"Quick check","timeLimitMinutes":10,"maxAttempts":%d,"passingScorePct":50,
                 "showAnswers":"AFTER_LAST_ATTEMPT","shuffleQuestions":false,"questions":[
                  {"type":"%s","prompt":"$2 \\\\times 3$ = ?","points":1,"expectedNumeric":6}]}
                """.formatted(maxAttempts, type);
    }

    private static String draftJson(String markdown) {
        return "{\"bodyMarkdown\":\"" + markdown + "\"}";
    }
}
