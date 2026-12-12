import { useAuth } from '@/auth/AuthContext';

/**
 * Teachers and administrators may download PDF files; students only read them in the page (no download, no new tab).
 * A user who is both teacher and student keeps the teacher's rights.
 */
export function useCanDownloadFiles(): boolean {
  const { hasRole } = useAuth();
  return hasRole('TEACHER', 'ADMIN');
}
