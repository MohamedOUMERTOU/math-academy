import { api } from './api';
import type {
  ContactMessage, CurriculumOutline, CurriculumSummary, ExamSummary, MathLevel, Page, PublicStats, Stream, TeacherPublic,
} from '@/types';

export interface CatalogQuery {
  q?: string;
  level?: MathLevel;
  stream?: Stream;
  page?: number;
  size?: number;
  sort?: string;
}

export const publicApi = {
  catalog: (query: CatalogQuery) =>
    api.get<Page<CurriculumSummary>>('/api/public/curricula', { params: query }).then((r) => r.data),
  featured: () => api.get<CurriculumSummary[]>('/api/public/curricula/featured').then((r) => r.data),
  curriculum: (id: number) => api.get<CurriculumOutline>(`/api/public/curricula/${id}`).then((r) => r.data),
  exams: (curriculumId: number) => api.get<ExamSummary[]>(`/api/public/curricula/${curriculumId}/exams`).then((r) => r.data),
  teachers: () => api.get<TeacherPublic[]>('/api/public/teachers').then((r) => r.data),
  stats: () => api.get<PublicStats>('/api/public/stats').then((r) => r.data),
  contact: (body: { name: string; email: string; subject: string; message: string }) =>
    api.post<ContactMessage>('/api/public/contact', body).then((r) => r.data),
};
