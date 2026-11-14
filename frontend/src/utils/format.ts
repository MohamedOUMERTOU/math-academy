import type {
  AttemptStatus, ContentStatus, CurriculumStatus, EnrollmentStatus, ExamKind, ExamSession, ExerciseDifficulty, MathLevel, QuestionType,
  ResourceType, Stream, UserRole,
} from '@/types';

// ---------------------------------------------------------------- Moroccan school system

export const LEVEL_LABELS: Record<MathLevel, string> = {
  PRIMARY: 'Primaire',
  MIDDLE_SCHOOL: 'Collège',
  COMMON_CORE: 'Tronc commun',
  FIRST_BAC: '1ère année Bac',
  SECOND_BAC: '2ème année Bac',
  UNIVERSITY: 'Supérieur',
};

export const MATH_LEVELS = Object.keys(LEVEL_LABELS) as MathLevel[];

export const STREAM_LABELS: Record<Stream, string> = {
  TC_SCIENCES: 'Tronc commun Sciences',
  TC_TECHNOLOGIQUE: 'Tronc commun Technologique',
  TC_LETTRES: 'Tronc commun Lettres et sciences humaines',
  SCIENCES_MATHS: 'Sciences mathématiques',
  SCIENCES_EXPERIMENTALES: 'Sciences expérimentales',
  SCIENCES_ECO_GESTION: 'Sciences économiques et gestion',
  SM_A: 'Sciences mathématiques A',
  SM_B: 'Sciences mathématiques B',
  PC: 'Sciences physiques (PC)',
  SVT: 'Sciences de la vie et de la terre (SVT)',
  SCIENCES_AGRONOMIQUES: 'Sciences agronomiques',
  SCIENCES_ECONOMIQUES: 'Sciences économiques',
  SGC: 'Sciences de gestion comptable',
  STE: 'Sciences et technologies électriques',
  STM: 'Sciences et technologies mécaniques',
  LETTRES_SH: 'Lettres et sciences humaines',
};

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
  return stream ? `${LEVEL_LABELS[level]} · ${STREAM_LABELS[stream]}` : LEVEL_LABELS[level];
}

export const EXAM_KIND_LABELS: Record<ExamKind, string> = { NATIONAL: 'Examen national', REGIONAL: 'Examen régional' };
export const EXAM_SESSION_LABELS: Record<ExamSession, string> = { NORMAL: 'Session normale', MAKEUP: 'Session de rattrapage' };

// ---------------------------------------------------------------- statuses and labels

export const ROLE_LABELS: Record<UserRole, string> = { ADMIN: 'Administrateur', TEACHER: 'Enseignant', STUDENT: 'Élève' };

export const CURRICULUM_STATUS_LABELS: Record<CurriculumStatus, string> = { DRAFT: 'Brouillon', PUBLISHED: 'Publié', ARCHIVED: 'Archivé' };
export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  DRAFT: 'Brouillon', PENDING: 'En validation', PUBLISHED: 'Publié', REJECTED: 'Modifications demandées', ARCHIVED: 'Archivé',
};
export const ENROLLMENT_STATUS_LABELS: Record<EnrollmentStatus, string> = {
  PENDING: 'En attente de validation', ACTIVE: 'Active', REJECTED: 'Refusée', CANCELLED: 'Annulée', COMPLETED: 'Terminée',
};
export const ATTEMPT_STATUS_LABELS: Record<AttemptStatus, string> = {
  IN_PROGRESS: 'En cours', SUBMITTED: 'En attente de correction', GRADED: 'Corrigé', EXPIRED: 'Temps écoulé',
};
export const DIFFICULTY_LABELS: Record<ExerciseDifficulty, string> = { EASY: 'Facile', MEDIUM: 'Moyen', HARD: 'Difficile' };
export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  PDF: 'PDF', VIDEO: 'Vidéo', DOCUMENT: 'Document', IMAGE: 'Image', LINK: 'Lien',
};
export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  MULTIPLE_CHOICE: 'Choix multiple',
  TRUE_FALSE: 'Vrai / faux',
  NUMERIC: 'Nombre',
  EXPRESSION: 'Expression mathématique',
  TEXT: 'Réponse rédigée (corrigée par l’enseignant)',
};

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
  if (price == null || Number(price) === 0) return 'Gratuit';
  return new Intl.NumberFormat('fr-MA', { style: 'currency', currency: 'MAD', maximumFractionDigits: 0 }).format(Number(price));
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(iso));
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
}

export function timeAgo(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((now.getTime() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'à l’instant';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `il y a ${days} j`;
  return formatDate(iso);
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return '';
  const units = ['o', 'Ko', 'Mo', 'Go'];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(value < 10 && i > 0 ? 1 : 0).replace('.', ',')} ${units[i]}`;
}

/** "3 leçons", "1 leçon" */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

export function capitalize(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, ' ');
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
