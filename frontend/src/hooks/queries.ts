import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { publicApi, type CatalogQuery } from '@/services/publicApi';
import { learningApi } from '@/services/learningApi';
import { teacherApi } from '@/services/teacherApi';
import { userApi } from '@/services/userApi';
import { adminApi } from '@/services/adminApi';
import { useAuth } from '@/auth/AuthContext';
import type { AccountStatus, CurriculumStatus, EnrollmentStatus, UserRole } from '@/types';

/** Central query keys, so mutations can invalidate precisely. */
export const qk = {
  featured: ['curricula', 'featured'] as const,
  catalog: (q: CatalogQuery) => ['curricula', 'catalog', q] as const,
  publicCurriculum: (id: number) => ['curricula', 'public', id] as const,
  publicExams: (id: number) => ['curricula', 'exams', id] as const,
  publicStats: ['public', 'stats'] as const,
  teachers: ['public', 'teachers'] as const,
  me: ['me'] as const,
  unread: ['notifications', 'unread'] as const,
  notifications: (page: number) => ['notifications', 'list', page] as const,
  // student
  studentDashboard: ['student', 'dashboard'] as const,
  myEnrollments: ['student', 'enrollments'] as const,
  learningCurriculum: (id: number) => ['student', 'curriculum', id] as const,
  learningLesson: (id: number) => ['student', 'lesson', id] as const,
  learningChapter: (id: number) => ['student', 'chapter', id] as const,
  controls: (semesterId: number) => ['student', 'controls', semesterId] as const,
  exercise: (id: number) => ['student', 'exercise', id] as const,
  results: ['student', 'results'] as const,
  exam: (id: number) => ['student', 'exam', id] as const,
  examExercises: (curriculumId: number) => ['student', 'exam-exercises', curriculumId] as const,
  mistakes: ['student', 'mistakes'] as const,
  lessonQuestions: (lessonId: number) => ['questions', 'lesson', lessonId] as const,
  // teacher
  teacherDashboard: ['teacher', 'dashboard'] as const,
  teacherLessons: ['teacher', 'lessons'] as const,
  assignedCurricula: ['teacher', 'assigned-curricula'] as const,
  teacherChapter: (chapterId: number) => ['teacher', 'chapter', chapterId] as const,
  assessmentStats: (kind: string, id: number) => ['teacher', 'stats', kind, id] as const,
  workspace: (lessonId: number) => ['teacher', 'workspace', lessonId] as const,
  versions: (lessonId: number) => ['teacher', 'versions', lessonId] as const,
  corrections: (page: number) => ['teacher', 'corrections', page] as const,
  teacherExams: ['teacher', 'exams'] as const,
  teacherCurricula: ['teacher', 'curricula'] as const,
  teacherChapters: (curriculumId: number) => ['teacher', 'chapters', curriculumId] as const,
  teacherQuestions: ['questions', 'teacher'] as const,
  // admin
  adminStats: ['admin', 'stats'] as const,
  adminUsers: (p: object) => ['admin', 'users', p] as const,
  roleRequests: ['admin', 'role-requests'] as const,
  adminCurricula: (p: object) => ['admin', 'curricula', p] as const,
  curriculumTree: (id: number) => ['admin', 'tree', id] as const,
  reviews: ['admin', 'reviews'] as const,
  adminEnrollments: (p: object) => ['admin', 'enrollments', p] as const,
  settings: ['admin', 'settings'] as const,
  audit: (p: object) => ['admin', 'audit', p] as const,
  messages: (page: number) => ['admin', 'messages', page] as const,
};

const validId = (id: number | undefined): id is number => id != null && Number.isFinite(id);

// ---- public
export const useFeaturedCurricula = () => useQuery({ queryKey: qk.featured, queryFn: publicApi.featured });
export const useCatalog = (q: CatalogQuery) =>
  useQuery({ queryKey: qk.catalog(q), queryFn: () => publicApi.catalog(q), placeholderData: keepPreviousData });
export const usePublicCurriculum = (id: number) =>
  useQuery({ queryKey: qk.publicCurriculum(id), queryFn: () => publicApi.curriculum(id), enabled: validId(id) });
export const usePublicExams = (curriculumId: number) =>
  useQuery({ queryKey: qk.publicExams(curriculumId), queryFn: () => publicApi.exams(curriculumId), enabled: validId(curriculumId) });
export const usePublicStats = () => useQuery({ queryKey: qk.publicStats, queryFn: publicApi.stats, staleTime: 60_000 });
export const useTeachers = () => useQuery({ queryKey: qk.teachers, queryFn: publicApi.teachers, staleTime: 5 * 60_000 });

// ---- any signed-in user
export const useMe = () => {
  const { authenticated } = useAuth();
  return useQuery({ queryKey: qk.me, queryFn: userApi.me, enabled: authenticated });
};
export const useUnreadCount = () => {
  const { authenticated } = useAuth();
  return useQuery({ queryKey: qk.unread, queryFn: userApi.unreadCount, enabled: authenticated, refetchInterval: 60_000 });
};
export const useNotifications = (page: number) =>
  useQuery({ queryKey: qk.notifications(page), queryFn: () => userApi.notifications(page), placeholderData: keepPreviousData });

// ---- student
export const useStudentDashboard = () => useQuery({ queryKey: qk.studentDashboard, queryFn: learningApi.dashboard });
export const useMyEnrollments = (enabled = true) =>
  useQuery({ queryKey: qk.myEnrollments, queryFn: learningApi.myEnrollments, enabled });
export const useLearningCurriculum = (id: number) =>
  useQuery({ queryKey: qk.learningCurriculum(id), queryFn: () => learningApi.curriculum(id), enabled: validId(id), retry: false });
export const useLessonView = (id: number) =>
  useQuery({ queryKey: qk.learningLesson(id), queryFn: () => learningApi.lesson(id), enabled: validId(id), retry: false });
export const useChapterView = (id: number) =>
  useQuery({ queryKey: qk.learningChapter(id), queryFn: () => learningApi.chapter(id), enabled: validId(id), retry: false });
export const useSemesterControls = (semesterId: number) =>
  useQuery({ queryKey: qk.controls(semesterId), queryFn: () => learningApi.controls(semesterId), enabled: validId(semesterId), retry: false });
export const useStudentExercise = (id: number) =>
  useQuery({ queryKey: qk.exercise(id), queryFn: () => learningApi.exercise(id), enabled: validId(id), retry: false });
export const useMyResults = () => useQuery({ queryKey: qk.results, queryFn: learningApi.results });
export const useExamPractice = (id: number) =>
  useQuery({ queryKey: qk.exam(id), queryFn: () => learningApi.exam(id), enabled: validId(id), retry: false });
export const useExamExercises = (curriculumId: number) =>
  useQuery({ queryKey: qk.examExercises(curriculumId), queryFn: () => learningApi.examExercises(curriculumId), enabled: validId(curriculumId), retry: false });
export const useMistakes = () => useQuery({ queryKey: qk.mistakes, queryFn: learningApi.mistakes });
export const useLessonQuestions = (lessonId: number) =>
  useQuery({ queryKey: qk.lessonQuestions(lessonId), queryFn: () => learningApi.questions(lessonId), enabled: validId(lessonId) });

// ---- teacher
export const useTeacherDashboard = () => useQuery({ queryKey: qk.teacherDashboard, queryFn: teacherApi.dashboard });
export const useAssessmentStats = (kind: 'quizzes' | 'exercises', id: number) =>
  useQuery({ queryKey: qk.assessmentStats(kind, id), queryFn: () => teacherApi.stats(kind, id), enabled: validId(id) });
export const useTeacherLessons = () => useQuery({ queryKey: qk.teacherLessons, queryFn: teacherApi.lessons });
export const useAssignedCurricula = () => useQuery({ queryKey: qk.assignedCurricula, queryFn: teacherApi.assignedCurricula });
export const useTeacherChapter = (chapterId: number) =>
  useQuery({ queryKey: qk.teacherChapter(chapterId), queryFn: () => teacherApi.chapter(chapterId), enabled: validId(chapterId), retry: false });
export const useWorkspace = (lessonId: number) =>
  useQuery({ queryKey: qk.workspace(lessonId), queryFn: () => teacherApi.workspace(lessonId), enabled: validId(lessonId), retry: false });
export const useVersions = (lessonId: number, enabled: boolean) =>
  useQuery({ queryKey: qk.versions(lessonId), queryFn: () => teacherApi.versions(lessonId), enabled: enabled && validId(lessonId) });
export const useCorrections = (page: number) =>
  useQuery({ queryKey: qk.corrections(page), queryFn: () => teacherApi.corrections(page), placeholderData: keepPreviousData });

export const useTeacherExams = () => useQuery({ queryKey: qk.teacherExams, queryFn: teacherApi.exams });
export const useTeacherCurricula = () => useQuery({ queryKey: qk.teacherCurricula, queryFn: teacherApi.curricula });
export const useTeacherChapters = (curriculumId: number) =>
  useQuery({ queryKey: qk.teacherChapters(curriculumId), queryFn: () => teacherApi.chapters(curriculumId), enabled: validId(curriculumId) });
export const useTeacherQuestions = () => useQuery({ queryKey: qk.teacherQuestions, queryFn: teacherApi.questions });

// ---- admin
export const useAdminStats = () => useQuery({ queryKey: qk.adminStats, queryFn: adminApi.stats });
export const useAdminUsers = (p: { role?: UserRole; status?: AccountStatus; q?: string; page?: number; size?: number }) =>
  useQuery({ queryKey: qk.adminUsers(p), queryFn: () => adminApi.users(p), placeholderData: keepPreviousData });
export const useRoleRequests = () => useQuery({ queryKey: qk.roleRequests, queryFn: () => adminApi.roleRequests() });
export const useAdminCurricula = (p: { q?: string; status?: CurriculumStatus; page?: number }) =>
  useQuery({ queryKey: qk.adminCurricula(p), queryFn: () => adminApi.curricula(p), placeholderData: keepPreviousData });
export const useCurriculumTree = (id: number) =>
  useQuery({ queryKey: qk.curriculumTree(id), queryFn: () => adminApi.curriculumTree(id), enabled: validId(id), retry: false });
export const useReviewQueue = () => useQuery({ queryKey: qk.reviews, queryFn: adminApi.reviews });
export const useAdminEnrollments = (p: { status?: EnrollmentStatus; q?: string; page?: number }) =>
  useQuery({ queryKey: qk.adminEnrollments(p), queryFn: () => adminApi.enrollments(p), placeholderData: keepPreviousData });
export const useSettings = () => useQuery({ queryKey: qk.settings, queryFn: adminApi.settings });
export const useAudit = (p: { entityType?: string; action?: string; page?: number }) =>
  useQuery({ queryKey: qk.audit(p), queryFn: () => adminApi.audit(p), placeholderData: keepPreviousData });
export const useContactMessages = (page: number) =>
  useQuery({ queryKey: qk.messages(page), queryFn: () => adminApi.messages(page), placeholderData: keepPreviousData });
