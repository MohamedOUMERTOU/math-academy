import i18n from '@/i18n';
import { languageInfo } from '@/i18n/languages';
import type {
  AttemptStatus, ContentStatus, CurriculumStatus, EnrollmentStatus, ExamKind, ExamSession, ExerciseDifficulty, LessonState, MathLevel, NotificationType,
  QuestionType, ResourceType, Stream, UserRole,
} from '@/types';

/*
 * Labels and formats follow the current interface language (i18n "common" namespace).
 * Components re-render on language change (see I18nRoot), so these helpers can read i18n directly.
 */
const t = (key: string, options?: Record<string, unknown>) => i18n.t(key as never, { ns: 'common', ...options }) as string;
const locale = () => languageInfo(i18n.resolvedLanguage).locale;

// ---------------------------------------------------------------- Moroccan school system

export const MATH_LEVELS: MathLevel[] = ['PRIMARY', 'MIDDLE_SCHOOL', 'COMMON_CORE', 'FIRST_BAC', 'SECOND_BAC', 'UNIVERSITY'];

export const levelLabel = (level: MathLevel) => t(`levels.${level}`);
export const streamLabel = (stream: Stream) => t(`streams.${stream}`);

/** Streams offered at each level (mirrors the backend {@code Stream} enum). Empty = no stream. */
export const LEVEL_STREAMS: Record<MathLevel, Stream[]> = {
  PRIMARY: [],
  MIDDLE_SCHOOL: [],
  COMMON_CORE: ['TC_SCIENCES', 'TC_TECHNOLOGIQUE', 'TC_LETTRES'],
  FIRST_BAC: ['SCIENCES_MATHS', 'SCIENCES_EXPERIMENTALES', 'SCIENCES_ECO_GESTION', 'STE', 'STM', 'LETTRES_SH'],
  SECOND_BAC: ['SM_A', 'SM_B', 'PC', 'SVT', 'SCIENCES_AGRONOMIQUES', 'SCIENCES_ECONOMIQUES', 'SGC', 'STE', 'STM', 'LETTRES_SH'],
  UNIVERSITY: [],
};

/** "2ème année Bac · Sciences économiques" */
export function levelAndStream(level: MathLevel, stream: Stream | null | undefined): string {
  return stream ? `${levelLabel(level)} · ${streamLabel(stream)}` : levelLabel(level);
}

export const examKindLabel = (kind: ExamKind) => t(`examKinds.${kind}`);
export const examSessionLabel = (session: ExamSession) => t(`examSessions.${session}`);

// ---------------------------------------------------------------- statuses and labels

export const roleLabel = (role: UserRole) => t(`roles.${role}`);
export const curriculumStatusLabel = (s: CurriculumStatus) => t(`curriculumStatus.${s}`);
export const contentStatusLabel = (s: ContentStatus) => t(`contentStatus.${s}`);
export const enrollmentStatusLabel = (s: EnrollmentStatus) => t(`enrollmentStatus.${s}`);
export const attemptStatusLabel = (s: AttemptStatus) => t(`attemptStatus.${s}`);
export const difficultyLabel = (d: ExerciseDifficulty) => t(`difficulty.${d}`);
export const resourceTypeLabel = (r: ResourceType) => t(`resourceTypes.${r}`);
export const questionTypeLabel = (q: QuestionType) => t(`questionTypes.${q}`);
export const lessonStateLabel = (s: LessonState) => t(`lessonState.${s}`);
export const QUESTION_TYPES: QuestionType[] = ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'NUMERIC', 'EXPRESSION', 'TEXT'];

type Tone = 'blue' | 'violet' | 'green' | 'amber' | 'red' | 'slate';

export const CURRICULUM_STATUS_TONE: Record<CurriculumStatus, Tone> = { DRAFT: 'amber', PUBLISHED: 'green', ARCHIVED: 'slate' };
export const CONTENT_STATUS_TONE: Record<ContentStatus, Tone> = {
  DRAFT: 'slate', PENDING: 'amber', PUBLISHED: 'green', REJECTED: 'red', ARCHIVED: 'slate',
};
export const ENROLLMENT_STATUS_TONE: Record<EnrollmentStatus, Tone> = {
  PENDING: 'amber', ACTIVE: 'blue', REJECTED: 'red', CANCELLED: 'slate', COMPLETED: 'green',
};
export const ATTEMPT_STATUS_TONE: Record<AttemptStatus, Tone> = {
  IN_PROGRESS: 'blue', SUBMITTED: 'amber', GRADED: 'green', EXPIRED: 'red',
};
export const DIFFICULTY_TONE: Record<ExerciseDifficulty, Tone> = { EASY: 'green', MEDIUM: 'blue', HARD: 'violet' };

// ---------------------------------------------------------------- numbers and dates

export function formatPrice(price: number | null | undefined): string {
  if (price == null || Number(price) === 0) return t('format.free');
  return new Intl.NumberFormat(locale(), { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(Number(price));
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(locale(), options).format(value);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return t('format.none');
  return new Intl.DateTimeFormat(locale(), { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return t('format.none');
  return new Intl.DateTimeFormat(locale(), { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
}

export function timeAgo(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((now.getTime() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return t('format.justNow');
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return t('format.minutesAgo', { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t('format.hoursAgo', { count: hours });
  const days = Math.round(hours / 24);
  if (days < 30) return t('format.daysAgo', { count: days });
  return formatDate(iso);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return t('format.minutes', { count: minutes });
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? t('format.hours', { count: h }) : t('format.hoursMinutes', { h, m });
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return '';
  const units = ['format.bytes', 'format.kilobytes', 'format.megabytes', 'format.gigabytes'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  const digits = value < 10 && i > 0 ? 1 : 0;
  return `${formatNumber(value, { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${t(units[i])}`;
}

export type CountKey = 'lessons' | 'chapters' | 'categories' | 'questions' | 'students' | 'points' | 'copies' | 'attempts' | 'exercises';

/** "3 leçons" / "3 lessons" / "3 دروس" (plural rules of the current language). */
export function countLabel(key: CountKey, count: number): string {
  return t(`count.${key}`, { count });
}

/** Converts YouTube / Vimeo watch URLs to embeddable URLs; returns null for other hosts. */
export function toEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com')) {
      const id = u.searchParams.get('v') ?? (u.pathname.startsWith('/embed/') ? u.pathname.split('/')[2] : null);
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (u.hostname === 'youtu.be') return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
    if (u.hostname.includes('vimeo.com')) {
      const id = u.pathname.split('/').filter(Boolean).pop();
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

/** An exercise counts as passed (lesson mastery) from this score, in %. Mirrors ProgressService.EXERCISE_PASS_PCT. */
export const EXERCISE_PASS_PCT = 50;

export const notificationTypeLabel = (type: NotificationType) => t(`notificationTypes.${type}`);

/** Above this size a PDF or an image is slow and costly to open on a phone with limited data. */
export const HEAVY_FILE_BYTES = 5 * 1024 * 1024;

export const isHeavyDocument = (file: File) =>
  file.size > HEAVY_FILE_BYTES && (file.type === 'application/pdf' || file.type.startsWith('image/'));
