import { api } from './api';
import type { Notification, Page, UserProfile, UserRole } from '@/types';

export const userApi = {
  me: () => api.get<UserProfile>('/api/me').then((r) => r.data),
  updateMe: (body: { firstName: string; lastName: string; phone?: string | null; bio?: string | null }) =>
    api.put<UserProfile>('/api/me', body).then((r) => r.data),
  requestRole: (role: UserRole, message?: string) =>
    api.post<UserProfile>('/api/me/role-request', { role, message }).then((r) => r.data),

  notifications: (page = 0) =>
    api.get<Page<Notification>>('/api/notifications', { params: { page } }).then((r) => r.data),
  unreadCount: () => api.get<{ count: number }>('/api/notifications/unread-count').then((r) => r.data.count),
  markRead: (id: number) => api.post<Notification>(`/api/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.post<{ count: number }>('/api/notifications/read-all').then((r) => r.data),
};
