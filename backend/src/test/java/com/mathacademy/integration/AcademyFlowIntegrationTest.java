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
