import { api } from './api';
import type {
  AccessUrl, AnswerInput, ChapterView, ExamSummary, AttemptResult, AttemptSummary, Enrollment, ExamPractice, ExamRevisionItem, ExerciseForStudent,
  LearningCurriculum, LessonQuestion, LessonView, Mistake, Page, Progress, QuizAttemptStart, StudentDashboard,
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
  chapter: (id: number) => api.get<ChapterView>(`/api/learning/chapters/${id}`).then((r) => r.data),
  /** Published contrôles of a semester. */
  controls: (semesterId: number) => api.get<ExamSummary[]>(`/api/learning/semesters/${semesterId}/controls`).then((r) => r.data),
  seriesUrl: (seriesId: number, part: 'statement' | 'solution' | 'video') =>
    api.get<AccessUrl>(`/api/learning/series/${seriesId}/${part}-url`).then((r) => r.data),
  complete: (lessonId: number) => api.post<Progress>(`/api/learning/lessons/${lessonId}/complete`).then((r) => r.data),
  accessUrl: (resourceId: number) => api.get<AccessUrl>(`/api/resources/${resourceId}/access-url`).then((r) => r.data),
  results: () => api.get<AttemptSummary[]>('/api/learning/results').then((r) => r.data),
  examUrl: (examId: number, part: 'subject' | 'solution' | 'video') =>
    api.get<AccessUrl>(`/api/learning/exams/${examId}/${part}-url`).then((r) => r.data),

  // exam practice: exercises by chapter and timed mock exams
  exam: (id: number) => api.get<ExamPractice>(`/api/learning/exams/${id}`).then((r) => r.data),
  examExercises: (curriculumId: number) =>
    api.get<ExamRevisionItem[]>(`/api/learning/curricula/${curriculumId}/exam-exercises`).then((r) => r.data),
  startExam: (id: number) => api.post<ExamPractice>(`/api/learning/exams/${id}/sessions`).then((r) => r.data),
  finishExam: (sessionId: number) => api.post<ExamPractice>(`/api/learning/exam-sessions/${sessionId}/finish`).then((r) => r.data),
  scoreExam: (sessionId: number, scores: Record<string, number>) =>
    api.put<ExamPractice>(`/api/learning/exam-sessions/${sessionId}/scores`, { scores }).then((r) => r.data),

  // error notebook
  mistakes: () => api.get<Mistake[]>('/api/student/mistakes').then((r) => r.data),

  // questions and answers under a lesson
  questions: (lessonId: number) => api.get<LessonQuestion[]>(`/api/learning/lessons/${lessonId}/questions`).then((r) => r.data),
  ask: (lessonId: number, body: string) =>
    api.post<LessonQuestion>(`/api/learning/lessons/${lessonId}/questions`, { body }).then((r) => r.data),
  answer: (questionId: number, body: string) =>
    api.post<LessonQuestion>(`/api/learning/questions/${questionId}/answers`, { body }).then((r) => r.data),
  deleteQuestion: (id: number) => api.delete(`/api/learning/questions/${id}`),
  deleteAnswer: (id: number) => api.delete(`/api/learning/answers/${id}`),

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
