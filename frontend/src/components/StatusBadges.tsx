import type { AttemptStatus, ContentStatus, CurriculumStatus, EnrollmentStatus } from '@/types';
import { Badge } from './ui/badge';
import {
  ATTEMPT_STATUS_LABELS, ATTEMPT_STATUS_TONE, CONTENT_STATUS_LABELS, CONTENT_STATUS_TONE, CURRICULUM_STATUS_LABELS, CURRICULUM_STATUS_TONE,
  ENROLLMENT_STATUS_LABELS, ENROLLMENT_STATUS_TONE,
} from '@/utils/format';

export function CurriculumStatusBadge({ status }: { status: CurriculumStatus }) {
  return <Badge variant={CURRICULUM_STATUS_TONE[status]}>{CURRICULUM_STATUS_LABELS[status]}</Badge>;
}


export function ContentStatusBadge({ status }: { status: ContentStatus }) {
  return <Badge variant={CONTENT_STATUS_TONE[status]}>{CONTENT_STATUS_LABELS[status]}</Badge>;
}

export function EnrollmentStatusBadge({ status }: { status: EnrollmentStatus }) {
  return <Badge variant={ENROLLMENT_STATUS_TONE[status]}>{ENROLLMENT_STATUS_LABELS[status]}</Badge>;
}


export function AttemptStatusBadge({ status }: { status: AttemptStatus }) {
  return <Badge variant={ATTEMPT_STATUS_TONE[status]}>{ATTEMPT_STATUS_LABELS[status]}</Badge>;
}
