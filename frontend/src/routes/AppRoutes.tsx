import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { PageSpinner } from '@/components/ui/Spinner';
import { PublicLayout } from '@/layouts/PublicLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { RequireRole } from '@/auth/RequireRole';
import { HomePage } from '@/pages/public/HomePage';
import { AboutPage } from '@/pages/public/AboutPage';
import { CatalogPage } from '@/pages/public/CatalogPage';
import { LevelsPage } from '@/pages/public/LevelsPage';
import { CurriculumDetailsPage } from '@/pages/public/CurriculumDetailsPage';
import { ContactPage } from '@/pages/public/ContactPage';
import { DashboardRedirect, LoginPage, RegisterPage } from '@/pages/public/AuthRedirectPages';
import { NotFoundPage, UnauthorizedPage } from '@/pages/public/StatusPages';
import type { UserRole } from '@/types';

// Dashboard areas are code-split: visitors of the public site do not download them.
const named = <T extends string>(loader: () => Promise<Record<T, React.ComponentType<never>>>, name: T) =>
  lazy(() => loader().then((m) => ({ default: m[name] as React.ComponentType })));

const ProfilePage = named(() => import('@/pages/shared/ProfilePage'), 'ProfilePage');
const NotificationsPage = named(() => import('@/pages/shared/NotificationsPage'), 'NotificationsPage');

const StudentDashboardPage = named(() => import('@/pages/student/StudentDashboardPage'), 'StudentDashboardPage');
const StudentCurriculaPage = named(() => import('@/pages/student/StudentCurriculaPage'), 'StudentCurriculaPage');
const CurriculumLearnPage = named(() => import('@/pages/student/CurriculumLearnPage'), 'CurriculumLearnPage');
const LessonPage = named(() => import('@/pages/student/LessonPage'), 'LessonPage');
const ChapterPage = named(() => import('@/pages/student/ChapterPage'), 'ChapterPage');
const ControlsPage = named(() => import('@/pages/student/ControlsPage'), 'ControlsPage');
const ExercisePage = named(() => import('@/pages/student/ExercisePage'), 'ExercisePage');
const QuizPage = named(() => import('@/pages/student/QuizPage'), 'QuizPage');
const ExamPracticePage = named(() => import('@/pages/student/ExamPracticePage'), 'ExamPracticePage');
const ExamRevisionPage = named(() => import('@/pages/student/ExamRevisionPage'), 'ExamRevisionPage');
const MistakesPage = named(() => import('@/pages/student/MistakesPage'), 'MistakesPage');
const StudentResultsPage = named(() => import('@/pages/student/StudentResultsPage'), 'StudentResultsPage');
const AttemptResultPage = lazy(() => import('@/pages/student/AttemptResultPage').then((m) => ({ default: m.AttemptResultPage })));

const TeacherDashboardPage = named(() => import('@/pages/teacher/TeacherDashboardPage'), 'TeacherDashboardPage');
const TeacherLessonsPage = named(() => import('@/pages/teacher/TeacherLessonsPage'), 'TeacherLessonsPage');
const LessonWorkspacePage = named(() => import('@/pages/teacher/LessonWorkspacePage'), 'LessonWorkspacePage');
const TeacherChapterPage = named(() => import('@/pages/teacher/TeacherChapterPage'), 'TeacherChapterPage');
const ExerciseEditorPage = named(() => import('@/pages/teacher/ExerciseEditorPage'), 'ExerciseEditorPage');
const QuizEditorPage = named(() => import('@/pages/teacher/QuizEditorPage'), 'QuizEditorPage');
const TeacherExamsPage = named(() => import('@/pages/teacher/TeacherExamsPage'), 'TeacherExamsPage');
const TeacherQuestionsPage = named(() => import('@/pages/teacher/TeacherQuestionsPage'), 'TeacherQuestionsPage');
const CorrectionsPage = named(() => import('@/pages/teacher/CorrectionsPage'), 'CorrectionsPage');
const CorrectionDetailPage = named(() => import('@/pages/teacher/CorrectionsPage'), 'CorrectionDetailPage');

const AdminDashboardPage = named(() => import('@/pages/admin/AdminDashboardPage'), 'AdminDashboardPage');
const AdminCurriculaPage = named(() => import('@/pages/admin/AdminCurriculaPage'), 'AdminCurriculaPage');
const AdminCurriculumEditorPage = named(() => import('@/pages/admin/AdminCurriculumEditorPage'), 'AdminCurriculumEditorPage');
const AdminReviewsPage = named(() => import('@/pages/admin/AdminReviewsPage'), 'AdminReviewsPage');
const AdminEnrollmentsPage = named(() => import('@/pages/admin/AdminEnrollmentsPage'), 'AdminEnrollmentsPage');
const AdminUsersPage = named(() => import('@/pages/admin/AdminUsersPage'), 'AdminUsersPage');
const AdminSettingsPage = named(() => import('@/pages/admin/AdminSettingsPage'), 'AdminSettingsPage');
const AdminAuditPage = named(() => import('@/pages/admin/AdminAuditPage'), 'AdminAuditPage');
const AdminMessagesPage = named(() => import('@/pages/admin/AdminMessagesPage'), 'AdminMessagesPage');

const STUDENT: UserRole[] = ['STUDENT'];
const STUDY: UserRole[] = ['STUDENT', 'TEACHER', 'ADMIN'];
const TEACHER: UserRole[] = ['TEACHER', 'ADMIN'];
const ADMIN: UserRole[] = ['ADMIN'];
const guard = (roles: UserRole[], page: ReactNode) => <RequireRole roles={roles}>{page}</RequireRole>;

export function AppRoutes() {
  return (
    <Routes>
      {/* Public site */}
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="niveaux" element={<LevelsPage />} />
        <Route path="curricula" element={<CatalogPage />} />
        <Route path="curricula/:curriculumId" element={<CurriculumDetailsPage />} />
        <Route path="courses" element={<Navigate to="/curricula" replace />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="unauthorized" element={<UnauthorizedPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Authenticated area */}
      <Route
        element={
          <RequireRole>
            <Suspense fallback={<PageSpinner />}>
              <DashboardLayout />
            </Suspense>
          </RequireRole>
        }
      >
        <Route path="dashboard" element={<DashboardRedirect />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="notifications" element={<NotificationsPage />} />

        <Route path="student" element={guard(STUDENT, <StudentDashboardPage />)} />
        <Route path="student/enrollments" element={guard(STUDENT, <StudentCurriculaPage />)} />
        <Route path="student/results" element={guard(STUDENT, <StudentResultsPage />)} />
        <Route path="student/mistakes" element={guard(STUDENT, <MistakesPage />)} />
        <Route path="student/curricula/:curriculumId" element={guard(STUDY, <CurriculumLearnPage />)} />
        <Route path="student/curricula/:curriculumId/exam-exercises" element={guard(STUDY, <ExamRevisionPage />)} />
        <Route path="student/exams/:examId" element={guard(STUDY, <ExamPracticePage />)} />
        <Route path="student/lessons/:lessonId" element={guard(STUDY, <LessonPage />)} />
        <Route path="student/chapters/:chapterId" element={guard(STUDY, <ChapterPage />)} />
        <Route path="student/curricula/:curriculumId/semesters/:semesterId/controls" element={guard(STUDY, <ControlsPage />)} />
        <Route path="student/exercises/:exerciseId" element={guard(STUDY, <ExercisePage />)} />
        <Route path="student/quizzes/:quizId" element={guard(STUDENT, <QuizPage />)} />
        <Route path="student/exercise-attempts/:attemptId" element={guard(STUDY, <AttemptResultPage kind="EXERCISE" />)} />
        <Route path="student/quiz-attempts/:attemptId" element={guard(STUDY, <AttemptResultPage kind="QUIZ" />)} />

        <Route path="teacher" element={guard(TEACHER, <TeacherDashboardPage />)} />
        <Route path="teacher/lessons" element={guard(TEACHER, <TeacherLessonsPage />)} />
        <Route path="teacher/lessons/:lessonId" element={guard(TEACHER, <LessonWorkspacePage />)} />
        <Route path="teacher/chapters/:chapterId" element={guard(TEACHER, <TeacherChapterPage />)} />
        <Route path="teacher/chapters/:chapterId/exercises/:exerciseId" element={guard(TEACHER, <ExerciseEditorPage />)} />
        <Route path="teacher/chapters/:chapterId/quizzes/:quizId" element={guard(TEACHER, <QuizEditorPage />)} />
        <Route path="teacher/exams" element={guard(TEACHER, <TeacherExamsPage />)} />
        <Route path="teacher/questions" element={guard(TEACHER, <TeacherQuestionsPage />)} />
        <Route path="teacher/corrections" element={guard(TEACHER, <CorrectionsPage />)} />
        <Route path="teacher/corrections/:attemptId" element={guard(TEACHER, <CorrectionDetailPage />)} />

        <Route path="admin" element={guard(ADMIN, <AdminDashboardPage />)} />
        <Route path="admin/curricula" element={guard(ADMIN, <AdminCurriculaPage />)} />
        <Route path="admin/curricula/:curriculumId" element={guard(ADMIN, <AdminCurriculumEditorPage />)} />
        <Route path="admin/reviews" element={guard(ADMIN, <AdminReviewsPage />)} />
        <Route path="admin/enrollments" element={guard(ADMIN, <AdminEnrollmentsPage />)} />
        <Route path="admin/users" element={guard(ADMIN, <AdminUsersPage />)} />
        <Route path="admin/settings" element={guard(ADMIN, <AdminSettingsPage />)} />
        <Route path="admin/audit" element={guard(ADMIN, <AdminAuditPage />)} />
        <Route path="admin/messages" element={guard(ADMIN, <AdminMessagesPage />)} />
      </Route>
    </Routes>
  );
}
