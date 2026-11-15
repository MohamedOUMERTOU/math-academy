package com.mathacademy.service;

import com.mathacademy.config.AcademyProperties;
import com.mathacademy.dto.EnrollmentDto;
import com.mathacademy.entity.Curriculum;
import com.mathacademy.entity.Enrollment;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.CurriculumStatus;
import com.mathacademy.enums.EnrollmentStatus;
import com.mathacademy.enums.UserRole;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.ForbiddenException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.repository.EnrollmentRepository;
import com.mathacademy.repository.UserProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class EnrollmentServiceTest {

    @Mock EnrollmentRepository enrollmentRepository;
    @Mock UserProfileRepository userProfileRepository;
    @Mock CurriculumService curriculumService;
    @Mock CurrentUserService currentUserService;
    @Mock ProgressService progressService;
    @Mock NotificationService notificationService;
    @Mock AuditService auditService;

    EnrollmentService service;
    UserProfile student;
    UserProfile admin;
    Curriculum curriculum;

    @BeforeEach
    void setUp() {
        AcademyProperties props = new AcademyProperties(List.of("http://localhost"),
                new AcademyProperties.Keycloak("http://kc", "r", "c", "s"),
                new AcademyProperties.Storage("local", "./s", "0123456789abcdef0123456789abcdef", 600, null),
                new AcademyProperties.Enrollment(50));
        service = new EnrollmentService(enrollmentRepository, userProfileRepository, curriculumService, currentUserService,
                progressService, notificationService, auditService, props);
        student = user(1L, UserRole.STUDENT);
        admin = user(9L, UserRole.ADMIN);
        curriculum = new Curriculum();
        curriculum.setId(10L);
        curriculum.setTitle("Algebra");
        curriculum.setStatus(CurriculumStatus.PUBLISHED);
    }

    private static UserProfile user(Long id, UserRole role) {
        UserProfile u = new UserProfile();
        u.setId(id);
        u.setRole(role);
        u.setKeycloakId("kc-" + id);
        u.setFirstName("User");
        u.setLastName(String.valueOf(id));
        return u;
    }

    private Enrollment enrollment(EnrollmentStatus status) {
        Enrollment e = new Enrollment();
        e.setId(100L);
        e.setStudent(student);
        e.setCurriculum(curriculum);
        e.setStatus(status);
        return e;
    }

    private static ProgressService.CurriculumProgress progress(int percent) {
        return new ProgressService.CurriculumProgress(percent / 10, 10, percent, Set.of(), null, Map.of());
    }

    @Test
    void requestStaysPendingUntilAnAdminApproves() {
        when(currentUserService.require()).thenReturn(student);
        when(curriculumService.findPublished(10L)).thenReturn(curriculum);

        EnrollmentDto dto = service.request(10L);

        assertThat(dto.status()).isEqualTo(EnrollmentStatus.PENDING);
        verify(notificationService).notifyAdmins(any(), any(), any(), eq("/admin/enrollments"));
    }

    @Test
    void duplicateRequestIsRejected() {
        when(currentUserService.require()).thenReturn(student);
        when(curriculumService.findPublished(10L)).thenReturn(curriculum);
        when(enrollmentRepository.existsByStudentIdAndCurriculumIdAndStatusIn(eq(1L), eq(10L), any())).thenReturn(true);

        assertThatThrownBy(() -> service.request(10L))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("déjà inscrit");
        verify(enrollmentRepository, never()).saveAndFlush(any());
    }

    @Test
    void unpublishedCurriculumCannotBeRequested() {
        when(currentUserService.require()).thenReturn(student);
        when(curriculumService.findPublished(10L)).thenThrow(new NotFoundException("Curriculum", 10L));

        assertThatThrownBy(() -> service.request(10L)).isInstanceOf(NotFoundException.class);
    }

    @Test
    void adminApprovalActivatesAndIsAudited() {
        Enrollment e = enrollment(EnrollmentStatus.PENDING);
        when(currentUserService.require()).thenReturn(admin);
        when(enrollmentRepository.findById(100L)).thenReturn(Optional.of(e));
        when(progressService.compute(anyLong(), anyLong())).thenReturn(progress(0));

        EnrollmentDto dto = service.changeStatus(100L, EnrollmentStatus.ACTIVE, "Welcome");

        assertThat(dto.status()).isEqualTo(EnrollmentStatus.ACTIVE);
        assertThat(e.getActivatedAt()).isNotNull();
        assertThat(e.getDecisionNote()).isEqualTo("Welcome");
        verify(auditService).record(eq("ENROLLMENT_ACTIVE"), eq("Enrollment"), eq(100L), anyMap());
    }

    @Test
    void illegalTransitionIsRejected() {
        when(currentUserService.require()).thenReturn(admin);
        when(enrollmentRepository.findById(100L)).thenReturn(Optional.of(enrollment(EnrollmentStatus.REJECTED)));

        assertThatThrownBy(() -> service.changeStatus(100L, EnrollmentStatus.COMPLETED, null))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void studentCannotCancelAnotherStudentsEnrollment() {
        when(currentUserService.require()).thenReturn(user(2L, UserRole.STUDENT));
        when(enrollmentRepository.findById(100L)).thenReturn(Optional.of(enrollment(EnrollmentStatus.PENDING)));

        assertThatThrownBy(() -> service.cancel(100L)).isInstanceOf(ForbiddenException.class);
    }

    @Test
    void activeEnrollmentCannotBeCancelledPastTheProgressLimit() {
        when(currentUserService.require()).thenReturn(student);
        when(enrollmentRepository.findById(100L)).thenReturn(Optional.of(enrollment(EnrollmentStatus.ACTIVE)));
        when(progressService.compute(1L, 10L)).thenReturn(progress(60));

        assertThatThrownBy(() -> service.cancel(100L))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("50 %");
    }

    @Test
    void pendingEnrollmentCanAlwaysBeCancelled() {
        Enrollment e = enrollment(EnrollmentStatus.PENDING);
        when(currentUserService.require()).thenReturn(student);
        when(enrollmentRepository.findById(100L)).thenReturn(Optional.of(e));
        when(progressService.compute(1L, 10L)).thenReturn(progress(0));

        assertThat(service.cancel(100L).status()).isEqualTo(EnrollmentStatus.CANCELLED);
        assertThat(e.getCancelledAt()).isNotNull();
    }
}
