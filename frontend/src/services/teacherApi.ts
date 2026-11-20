import { api } from './api';
import type { AssessmentStats, AssignedLesson, AttemptResult, ChapterRef, CorrectionQueueItem, CurriculumRef, Exam, ExamExerciseInput, ExamRequest, LessonQuestion, Exercise, ExerciseRequest, LessonContent, LessonWorkspace, Page, Quiz, QuizRequest, Resource, ResourceType, TeacherDashboard, TipInput, ExerciseDifficulty } from '@/types';

export const teacherApi = {
  dashboard: () => api.get<TeacherDashboard>('/api/teacher/dashboard').then((r) => r.data),
  lessons: () => api.get<AssignedLesson[]>('/api/teacher/lessons').then((r) => r.data),

  // lesson content (versioned)
  workspace: (lessonId: number) => api.get<LessonWorkspace>(`/api/teacher/lessons/${lessonId}`).then((r) => r.data),
  saveDraft: (lessonId: number, bodyMarkdown: string) =>
    api.put<LessonWorkspace>(`/api/teacher/lessons/${lessonId}/draft`, { bodyMarkdown }).then((r) => r.data),
  // exercise series: statement PDF + optional solution PDF (in the working version)
  createSeries: (lessonId: number, title: string, difficulty: ExerciseDifficulty, statement: File, solution?: File | null) => {
    const form = new FormData();
    form.append('title', title);
    form.append('difficulty', difficulty);
    form.append('statement', statement);
    if (solution) form.append('solution', solution);
    return api.post<LessonWorkspace>(`/api/teacher/lessons/${lessonId}/series`, form).then((r) => r.data);
  },
  updateSeries: (id: number, title: string, difficulty: ExerciseDifficulty) =>
    api.put<LessonWorkspace>(`/api/teacher/series/${id}`, { title, difficulty }).then((r) => r.data),
  uploadSeriesFile: (id: number, part: 'statement' | 'solution', file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<LessonWorkspace>(`/api/teacher/series/${id}/${part}`, form).then((r) => r.data);
  },
  removeSeriesSolution: (id: number) => api.delete<LessonWorkspace>(`/api/teacher/series/${id}/solution`).then((r) => r.data),
  moveSeries: (id: number, direction: -1 | 1) =>
    api.post<LessonWorkspace>(`/api/teacher/series/${id}/move`, null, { params: { direction } }).then((r) => r.data),
  deleteSeries: (id: number) => api.delete<LessonWorkspace>(`/api/teacher/series/${id}`).then((r) => r.data),
  saveTips: (lessonId: number, tips: TipInput[]) =>
    api.put<LessonWorkspace>(`/api/teacher/lessons/${lessonId}/tips`, { tips }).then((r) => r.data),
  submit: (lessonId: number) => api.post<LessonWorkspace>(`/api/teacher/lessons/${lessonId}/submit`).then((r) => r.data),
  withdraw: (lessonId: number) => api.post<LessonWorkspace>(`/api/teacher/lessons/${lessonId}/withdraw`).then((r) => r.data),
  versions: (lessonId: number) => api.get<LessonContent[]>(`/api/teacher/lessons/${lessonId}/versions`).then((r) => r.data),

  // resources (always added to the working version)
  uploadResource: (lessonId: number, file: File, title?: string, onProgress?: (pct: number) => void) => {
    const form = new FormData();
    form.append('file', file);
    if (title) form.append('title', title);
    return api
      .post<Resource>(`/api/teacher/lessons/${lessonId}/resources`, form, {
        onUploadProgress: (e) => onProgress?.(e.total ? Math.round((e.loaded * 100) / e.total) : 0),
      })
      .then((r) => r.data);
  },
  addLink: (lessonId: number, body: { title: string; url: string; type?: ResourceType }) =>
    api.post<Resource>(`/api/teacher/lessons/${lessonId}/resources/link`, body).then((r) => r.data),
  deleteResource: (id: number) => api.delete(`/api/teacher/resources/${id}`),

  // exercises
  createExercise: (lessonId: number, body: ExerciseRequest) =>
    api.post<Exercise>(`/api/teacher/lessons/${lessonId}/exercises`, body).then((r) => r.data),
  updateExercise: (id: number, body: ExerciseRequest) => api.put<Exercise>(`/api/teacher/exercises/${id}`, body).then((r) => r.data),
  submitExercise: (id: number) => api.post<Exercise>(`/api/teacher/exercises/${id}/submit`).then((r) => r.data),
  withdrawExercise: (id: number) => api.post<Exercise>(`/api/teacher/exercises/${id}/withdraw`).then((r) => r.data),
  deleteExercise: (id: number) => api.delete(`/api/teacher/exercises/${id}`),

  // quizzes
  createQuiz: (lessonId: number, body: QuizRequest) =>
    api.post<Quiz>(`/api/teacher/lessons/${lessonId}/quizzes`, body).then((r) => r.data),
  updateQuiz: (id: number, body: QuizRequest) => api.put<Quiz>(`/api/teacher/quizzes/${id}`, body).then((r) => r.data),
  submitQuiz: (id: number) => api.post<Quiz>(`/api/teacher/quizzes/${id}/submit`).then((r) => r.data),
  withdrawQuiz: (id: number) => api.post<Quiz>(`/api/teacher/quizzes/${id}/withdraw`).then((r) => r.data),
  deleteQuiz: (id: number) => api.delete(`/api/teacher/quizzes/${id}`),

  // results question by question (first attempt of each student)
  stats: (kind: 'quizzes' | 'exercises', id: number) =>
    api.get<AssessmentStats>(`/api/teacher/${kind}/${id}/stats`).then((r) => r.data),

  // past exams
  curricula: () => api.get<CurriculumRef[]>('/api/teacher/curricula').then((r) => r.data),
  exams: () => api.get<Exam[]>('/api/teacher/exams').then((r) => r.data),
  createExam: (curriculumId: number, body: ExamRequest) =>
    api.post<Exam>(`/api/teacher/curricula/${curriculumId}/exams`, body).then((r) => r.data),
  updateExam: (id: number, body: ExamRequest) => api.put<Exam>(`/api/teacher/exams/${id}`, body).then((r) => r.data),
  uploadExamFile: (id: number, part: 'subject' | 'solution', file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<Exam>(`/api/teacher/exams/${id}/${part}`, form).then((r) => r.data);
  },
  chapters: (curriculumId: number) => api.get<ChapterRef[]>(`/api/teacher/curricula/${curriculumId}/chapters`).then((r) => r.data),
  saveExamExercises: (id: number, exercises: ExamExerciseInput[]) =>
    api.put<Exam>(`/api/teacher/exams/${id}/exercises`, { exercises }).then((r) => r.data),
  submitExam: (id: number) => api.post<Exam>(`/api/teacher/exams/${id}/submit`).then((r) => r.data),
  withdrawExam: (id: number) => api.post<Exam>(`/api/teacher/exams/${id}/withdraw`).then((r) => r.data),
  deleteExam: (id: number) => api.delete(`/api/teacher/exams/${id}`),

  // questions asked by students under my lessons
  questions: () => api.get<LessonQuestion[]>('/api/teacher/questions').then((r) => r.data),

  // corrections
  corrections: (page = 0) =>
    api.get<Page<CorrectionQueueItem>>('/api/teacher/corrections', { params: { page } }).then((r) => r.data),
  exerciseAttempt: (id: number) => api.get<AttemptResult>(`/api/teacher/exercise-attempts/${id}`).then((r) => r.data),
  correct: (attemptId: number, questionId: number, points: number, comment?: string) =>
    api.put<AttemptResult>(`/api/teacher/exercise-attempts/${attemptId}/questions/${questionId}/correction`, { points, comment })
      .then((r) => r.data),
};
