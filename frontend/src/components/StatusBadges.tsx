import type { AttemptStatus, ContentStatus, CurriculumStatus, EnrollmentStatus } from '@/types';
import { Badge } from './ui/badge';
import {
  attemptStatusLabel, ATTEMPT_STATUS_TONE, contentStatusLabel, CONTENT_STATUS_TONE, curriculumStatusLabel, CURRICULUM_STATUS_TONE,
  enrollmentStatusLabel, ENROLLMENT_STATUS_TONE,
} from '@/utils/format';

export function CurriculumStatusBadge({ status }: { status: CurriculumStatus }) {
  return <Badge variant={CURRICULUM_STATUS_TONE[status]}>{curriculumStatusLabel(status)}</Badge>;
}


export function ContentStatusBadge({ status }: { status: ContentStatus }) {
  return <Badge variant={CONTENT_STATUS_TONE[status]}>{contentStatusLabel(status)}</Badge>;
}

export function EnrollmentStatusBadge({ status }: { status: EnrollmentStatus }) {
  return <Badge variant={ENROLLMENT_STATUS_TONE[status]}>{enrollmentStatusLabel(status)}</Badge>;
}


/** Quizzes are graded automatically: a submitted quiz attempt shows as graded, only exercises wait for the teacher. */
export function AttemptStatusBadge({ status, kind }: { status: AttemptStatus; kind?: 'QUIZ' | 'EXERCISE' }) {
  const shown: AttemptStatus = kind === 'QUIZ' && status === 'SUBMITTED' ? 'GRADED' : status;
  return <Badge variant={ATTEMPT_STATUS_TONE[shown]}>{attemptStatusLabel(shown)}</Badge>;
}
