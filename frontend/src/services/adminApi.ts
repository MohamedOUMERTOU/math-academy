import { api } from './api';
import type {
  AccountStatus, AdminStats, Assignment, AuditEntry, CategoryNode, ChapterNode, ContactMessage, CurriculumOutline,
  CurriculumRequest, CurriculumStatus, CurriculumSummary, Enrollment, EnrollmentStatus, Exam, Exercise, LessonContent, LessonNode,
  Page, Quiz, ReviewKind, ReviewQueueItem, Setting, UserProfile, UserRole,
} from '@/types';

export type StructureLevel = 'categories' | 'chapters' | 'lessons';

export const adminApi = {
  stats: () => api.get<AdminStats>('/api/admin/stats').then((r) => r.data),

  // users and roles
  users: (params: { role?: UserRole; status?: AccountStatus; q?: string; page?: number; size?: number }) =>
    api.get<Page<UserProfile>>('/api/admin/users', { params }).then((r) => r.data),
  setUserStatus: (id: number, status: AccountStatus) =>
    api.patch<UserProfile>(`/api/admin/users/${id}/status`, { status }).then((r) => r.data),
  roleRequests: (page = 0) =>
    api.get<Page<UserProfile>>('/api/admin/role-requests', { params: { page } }).then((r) => r.data),
  approveRole: (userId: number) => api.post<UserProfile>(`/api/admin/role-requests/${userId}/approve`).then((r) => r.data),
  rejectRole: (userId: number) => api.post<UserProfile>(`/api/admin/role-requests/${userId}/reject`).then((r) => r.data),

  // curricula
  curricula: (params: { q?: string; status?: CurriculumStatus; page?: number }) =>
    api.get<Page<CurriculumSummary>>('/api/admin/curricula', { params }).then((r) => r.data),
  curriculumTree: (id: number) => api.get<CurriculumOutline>(`/api/admin/curricula/${id}`).then((r) => r.data),
  createCurriculum: (body: CurriculumRequest) => api.post<CurriculumSummary>('/api/admin/curricula', body).then((r) => r.data),
  updateCurriculum: (id: number, body: CurriculumRequest) =>
    api.put<CurriculumSummary>(`/api/admin/curricula/${id}`, body).then((r) => r.data),
  setCurriculumStatus: (id: number, status: CurriculumStatus) =>
    api.patch<CurriculumSummary>(`/api/admin/curricula/${id}/status`, { status }).then((r) => r.data),
  deleteCurriculum: (id: number) => api.delete(`/api/admin/curricula/${id}`),
  uploadThumbnail: (id: number, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<CurriculumSummary>(`/api/admin/curricula/${id}/thumbnail`, form).then((r) => r.data);
  },

  // structure: categories, chapters, lessons
  addCategory: (curriculumId: number, body: { name: string; description?: string }) =>
    api.post<CategoryNode>(`/api/admin/curricula/${curriculumId}/categories`, body).then((r) => r.data),
  addChapter: (categoryId: number, body: { title: string; description?: string }) =>
    api.post<ChapterNode>(`/api/admin/categories/${categoryId}/chapters`, body).then((r) => r.data),
  addLesson: (chapterId: number, body: { title: string; summary?: string; estimatedMinutes: number }) =>
    api.post<LessonNode>(`/api/admin/chapters/${chapterId}/lessons`, body).then((r) => r.data),
  updateCategory: (id: number, body: { name: string; description?: string }) =>
    api.put<CategoryNode>(`/api/admin/categories/${id}`, body).then((r) => r.data),
  updateChapter: (id: number, body: { title: string; description?: string }) =>
    api.put<ChapterNode>(`/api/admin/chapters/${id}`, body).then((r) => r.data),
  updateLesson: (id: number, body: { title: string; summary?: string; estimatedMinutes: number }) =>
    api.put<LessonNode>(`/api/admin/lessons/${id}`, body).then((r) => r.data),
  setActive: (level: StructureLevel, id: number, active: boolean) =>
    api.patch(`/api/admin/${level}/${id}/active`, { active }),
  remove: (level: StructureLevel, id: number) => api.delete(`/api/admin/${level}/${id}`),
  /** {@code parentPath} e.g. "curricula/3/categories", "categories/5/chapters", "chapters/8/lessons". */
  reorder: (parentPath: string, ids: number[]) => api.put(`/api/admin/${parentPath}/order`, { ids }),
  assignTeacher: (lessonId: number, teacherId: number) =>
    api.put<Assignment>(`/api/admin/lessons/${lessonId}/teacher`, { teacherId }).then((r) => r.data),
  revokeTeacher: (lessonId: number) => api.delete(`/api/admin/lessons/${lessonId}/teacher`),

  // reviews
  reviews: () => api.get<ReviewQueueItem[]>('/api/admin/reviews').then((r) => r.data),
  content: (id: number) => api.get<LessonContent>(`/api/admin/contents/${id}`).then((r) => r.data),
  exercise: (id: number) => api.get<Exercise>(`/api/admin/exercises/${id}`).then((r) => r.data),
  quiz: (id: number) => api.get<Quiz>(`/api/admin/quizzes/${id}`).then((r) => r.data),
  exam: (id: number) => api.get<Exam>(`/api/admin/exams/${id}`).then((r) => r.data),
  approve: (kind: ReviewKind, id: number) => api.post(`/api/admin/${reviewPath(kind)}/${id}/approve`).then((r) => r.data),
  reject: (kind: ReviewKind, id: number, comment: string) =>
    api.post(`/api/admin/${reviewPath(kind)}/${id}/reject`, { comment }).then((r) => r.data),

  // enrollments
  enrollments: (params: { status?: EnrollmentStatus; q?: string; page?: number }) =>
    api.get<Page<Enrollment>>('/api/admin/enrollments', { params }).then((r) => r.data),
  setEnrollmentStatus: (id: number, status: EnrollmentStatus, note?: string) =>
    api.patch<Enrollment>(`/api/admin/enrollments/${id}/status`, { status, note }).then((r) => r.data),

  // settings, audit, messages
  settings: () => api.get<Setting[]>('/api/admin/settings').then((r) => r.data),
  updateSetting: (key: string, value: string) => api.put<Setting>(`/api/admin/settings/${key}`, { value }).then((r) => r.data),
  audit: (params: { entityType?: string; action?: string; page?: number }) =>
    api.get<Page<AuditEntry>>('/api/admin/audit', { params }).then((r) => r.data),
  messages: (page = 0) => api.get<Page<ContactMessage>>('/api/admin/messages', { params: { page } }).then((r) => r.data),
  markHandled: (id: number) => api.post<ContactMessage>(`/api/admin/messages/${id}/handled`).then((r) => r.data),
};

function reviewPath(kind: ReviewKind): string {
  return { CONTENT: 'contents', EXERCISE: 'exercises', QUIZ: 'quizzes', EXAM: 'exams' }[kind];
}
