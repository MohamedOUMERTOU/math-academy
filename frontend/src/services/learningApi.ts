import { api } from './api';
import type {
  AccessUrl, AnswerInput, AttemptResult, AttemptSummary, Enrollment, ExerciseForStudent, LearningCurriculum, LessonView, Page,
  Progress, QuizAttemptStart, StudentDashboard,
} from '@/types';

export const learningApi = {
  dashboard: () => api.get<StudentDashboard>('/api/student/dashboard').then((r) => r.data),

  // enrollments
  enroll: (curriculumId: number) => api.post<Enrollment>('/api/enrollments', { curriculumId }).then((r) => r.data),
  myEnrollments: () => api.get<Page<Enrollment>>('/api/enrollments/mine', { params: { size: 50 } }).then((r) => r.data),
  cancel: (id: number) => api.post<Enrollment>(`/api/enrollments/${id}/cancel`).then((r) => r.data),

  // studying
  curriculum: (id: number) => api.get<LearningCurriculum>(`/api/learning/curricula/${id}`).then((r) => r.data),
  lesson: (id: number) => api.get<LessonView>(`/api/learning/lessons/${id}`).then((r) => r.data),
  complete: (lessonId: number) => api.post<Progress>(`/api/learning/lessons/${lessonId}/complete`).then((r) => r.data),
  accessUrl: (resourceId: number) => api.get<AccessUrl>(`/api/resources/${resourceId}/access-url`).then((r) => r.data),
  results: () => api.get<AttemptSummary[]>('/api/learning/results').then((r) => r.data),
  examUrl: (examId: number, part: 'subject' | 'solution' | 'video') =>
    api.get<AccessUrl>(`/api/learning/exams/${examId}/${part}-url`).then((r) => r.data),

  // exercises
  exercise: (id: number) => api.get<ExerciseForStudent>(`/api/learning/exercises/${id}`).then((r) => r.data),
  submitExercise: (id: number, answers: AnswerInput[]) =>
    api.post<AttemptResult>(`/api/learning/exercises/${id}/attempts`, { answers }).then((r) => r.data),
  exerciseAttempt: (id: number) => api.get<AttemptResult>(`/api/learning/exercise-attempts/${id}`).then((r) => r.data),

  // quizzes
  startQuiz: (id: number) => api.post<QuizAttemptStart>(`/api/learning/quizzes/${id}/attempts`).then((r) => r.data),
  submitQuiz: (attemptId: number, answers: AnswerInput[]) =>
    api.post<AttemptResult>(`/api/learning/quiz-attempts/${attemptId}/submit`, { answers }).then((r) => r.data),
  quizAttempt: (id: number) => api.get<AttemptResult>(`/api/learning/quiz-attempts/${id}`).then((r) => r.data),
};
