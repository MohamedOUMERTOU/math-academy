// Mirrors the backend DTOs (com.mathacademy.dto). Keep in sync with the API.

export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED';
export type RoleRequestStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type CurriculumStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type ContentStatus = 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REJECTED' | 'ARCHIVED';
export type EnrollmentStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export type MathLevel = 'PRIMARY' | 'MIDDLE_SCHOOL' | 'COMMON_CORE' | 'FIRST_BAC' | 'SECOND_BAC' | 'UNIVERSITY';
export type Stream =
  | 'TC_SCIENCES' | 'TC_TECHNOLOGIQUE' | 'TC_LETTRES'
  | 'SCIENCES_MATHS' | 'SCIENCES_EXPERIMENTALES' | 'SCIENCES_ECO_GESTION'
  | 'SM_A' | 'SM_B' | 'PC' | 'SVT' | 'SCIENCES_AGRONOMIQUES' | 'SCIENCES_ECONOMIQUES' | 'SGC'
  | 'STE' | 'STM' | 'LETTRES_SH';
export type ExamKind = 'NATIONAL' | 'REGIONAL';
export type ExamSession = 'NORMAL' | 'MAKEUP';
export type ResourceType = 'PDF' | 'VIDEO' | 'DOCUMENT' | 'IMAGE' | 'LINK';
export type ExerciseDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'NUMERIC' | 'TEXT' | 'EXPRESSION';
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED' | 'EXPIRED';
export type AnswerVisibility = 'AFTER_SUBMIT' | 'AFTER_LAST_ATTEMPT' | 'NEVER';
export type ReviewDecision = 'APPROVED' | 'REJECTED';
export type ReviewKind = 'CONTENT' | 'EXERCISE' | 'QUIZ' | 'EXAM';
export type NotificationType = 'INFO' | 'ENROLLMENT' | 'CONTENT' | 'ACCOUNT' | 'SYSTEM';

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

// ---------------------------------------------------------------- people

export interface TeacherSummary {
  id: number;
  fullName: string;
  bio: string | null;
}

export interface TeacherPublic extends TeacherSummary {
  assignedLessons: number;
}

export interface UserProfile {
  id: number;
  keycloakId: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  fullName: string | null;
  phone: string | null;
  bio: string | null;
  role: UserRole;
  status: AccountStatus;
  requestedRole: UserRole | null;
  roleRequestStatus: RoleRequestStatus;
  roleRequestMessage: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------- curriculum

export interface CurriculumSummary {
  id: number;
  title: string;
  slug: string;
  shortDescription: string;
  level: MathLevel;
  stream: Stream | null;
  thumbnailUrl: string | null;
  price: number | null;
  free: boolean;
  status: CurriculumStatus;
  featured: boolean;
  categoryCount: number;
  chapterCount: number;
  lessonCount: number;
  createdAt: string;
}

export interface LessonNode {
  id: number;
  title: string;
  summary: string | null;
  position: number;
  estimatedMinutes: number;
  active: boolean;
  /** Admin view only. */
  teacher: TeacherSummary | null;
  /** Has published content. */
  available: boolean;
  /** Admin view only. */
  workingStatus: ContentStatus | null;
  /** Student view only: the lesson is mastered (counts towards progress). */
  completed: boolean | null;
  /** Student view only. */
  state: LessonState | null;
}

/** MASTERED = the lesson's quizzes and exercises are passed (or, without any, it was marked as read). */
export type LessonState = 'NOT_STARTED' | 'IN_PROGRESS' | 'MASTERED';

export interface ChapterNode {
  id: number;
  title: string;
  description: string | null;
  position: number;
  active: boolean;
  lessons: LessonNode[];
}

export interface CategoryNode {
  id: number;
  name: string;
  description: string | null;
  position: number;
  active: boolean;
  chapters: ChapterNode[];
}

export interface CurriculumOutline {
  curriculum: CurriculumSummary;
  description: string;
  categories: CategoryNode[];
  enrolledStudents: number;
}

export interface CurriculumRequest {
  title: string;
  description: string;
  level: MathLevel;
  stream: Stream | null;
  price: number | null;
  featured?: boolean;
}

export interface LessonContext {
  /** Null for exams (they belong to a curriculum, not a lesson). */
  lessonId: number | null;
  lessonTitle: string;
  lessonSummary: string | null;
  chapterId: number;
  chapterTitle: string;
  categoryId: number;
  categoryName: string;
  curriculumId: number;
  curriculumTitle: string;
}

export interface Assignment {
  lessonId: number;
  teacher: TeacherSummary;
  assignedAt: string;
}

// ---------------------------------------------------------------- content

export interface Resource {
  id: number;
  contentId: number;
  title: string;
  type: ResourceType;
  externalUrl: string | null;
  originalFilename: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  position: number;
  createdAt: string;
}

export interface AccessUrl {
  url: string;
  expiresAt: string | null;
  contentType: string | null;
  type: ResourceType;
}

/** What a lesson tip is about: the course, a PDF series, an exam paper of the chapter, or an online exercise. */
export type TipTarget = 'COURSE' | 'SERIES' | 'EXAM' | 'EXERCISE';

/** An exercise series of a lesson: statement PDF and optional solution PDF. */
export interface Series {
  id: number;
  position: number;
  title: string;
  difficulty: ExerciseDifficulty;
  statement: Resource | null;
  solution: Resource | null;
}

export interface LessonTip {
  id: number;
  targetType: TipTarget;
  /** Exercise or exam exercise id; null for the course. */
  targetId: number | null;
  body: string;
}

export interface TipInput {
  targetType: TipTarget;
  targetId: number | null;
  body: string;
}

export interface LessonContent {
  id: number;
  lessonId: number;
  version: number;
  bodyMarkdown: string;
  status: ContentStatus;
  authorName: string;
  submittedAt: string | null;
  publishedAt: string | null;
  reviewComment: string | null;
  resources: Resource[];
  tips: LessonTip[];
  series: Series[];
  updatedAt: string;
}

export interface Review {
  id: number;
  kind: ReviewKind;
  targetId: number;
  version: number | null;
  reviewerName: string;
  decision: ReviewDecision;
  comment: string | null;
  automatic: boolean;
  createdAt: string;
}

export interface LessonWorkspace {
  lesson: LessonContext;
  published: LessonContent | null;
  working: LessonContent | null;
  approvalRequired: boolean;
  reviews: Review[];
  exercises: Exercise[];
  quizzes: Quiz[];
  /** Published exam papers covering the lesson's chapter (tips can be attached to them). */
  exams: ExamSummary[];
}

export interface AssignedLesson {
  lesson: LessonContext;
  visibleToStudents: boolean;
  publishedVersion: number | null;
  publishedAt: string | null;
  workingVersion: number | null;
  workingStatus: ContentStatus | null;
  assignedAt: string;
}

export interface ReviewQueueItem {
  kind: ReviewKind;
  id: number;
  title: string;
  version: number | null;
  lesson: LessonContext;
  authorName: string;
  submittedAt: string | null;
}

// ---------------------------------------------------------------- past exams

export interface ExamRequest {
  kind: ExamKind;
  year: number;
  session: ExamSession;
  title?: string | null;
  solutionVideoUrl?: string | null;
  durationMinutes?: number | null;
  /** Chapters the paper covers; omitted keeps them unchanged. */
  chapterIds?: number[];
}

export interface Exam {
  id: number;
  curriculumId: number;
  curriculumTitle: string;
  kind: ExamKind;
  year: number;
  session: ExamSession;
  title: string;
  customTitle: string | null;
  subjectFilename: string | null;
  subjectSizeBytes: number | null;
  solutionFilename: string | null;
  solutionSizeBytes: number | null;
  solutionVideoUrl: string | null;
  status: ContentStatus;
  reviewComment: string | null;
  authorName: string;
  updatedAt: string;
  durationMinutes: number | null;
  exercises: ExamExercise[];
  /** Chapters the paper covers: it is listed on their lessons. */
  chapterIds: number[];
}

export interface ExamSummary {
  id: number;
  kind: ExamKind;
  year: number;
  session: ExamSession;
  title: string;
  hasSubject: boolean;
  hasSolution: boolean;
  hasSolutionVideo: boolean;
  subjectSizeBytes: number | null;
  solutionSizeBytes: number | null;
  durationMinutes: number | null;
  exerciseCount: number;
}

/** One exercise of a past exam. `solution` is null while the student has a mock exam in progress on that paper. */
export interface ExamExercise {
  id: number;
  position: number;
  title: string;
  chapterId: number | null;
  chapterTitle: string | null;
  points: number | null;
  statement: string | null;
  solution: string | null;
  hasSolution: boolean;
}

export interface ExamExerciseInput {
  title: string;
  chapterId: number | null;
  points: number | null;
  statement: string | null;
  solution: string | null;
}

export interface ChapterRef {
  id: number;
  title: string;
  categoryName: string;
}

/** A mock exam of the student. `scores`: exam exercise id → points the student gave themself. */
export interface ExamSessionInfo {
  id: number;
  examId: number;
  startedAt: string;
  deadlineAt: string | null;
  endedAt: string | null;
  open: boolean;
  scores: Record<string, number>;
  score: number | null;
  maxScore: number | null;
}

export interface ExamPractice {
  id: number;
  curriculumId: number;
  curriculumTitle: string;
  kind: ExamKind;
  year: number;
  session: ExamSession;
  title: string;
  durationMinutes: number | null;
  hasSubject: boolean;
  subjectSizeBytes: number | null;
  hasSolution: boolean;
  solutionSizeBytes: number | null;
  hasSolutionVideo: boolean;
  solutionsVisible: boolean;
  serverTime: string;
  exercises: ExamExercise[];
  current: ExamSessionInfo | null;
  history: ExamSessionInfo[];
}

export interface ExamRevisionItem {
  examId: number;
  examTitle: string;
  year: number;
  exercise: ExamExercise;
}

export interface CurriculumRef {
  id: number;
  title: string;
  level: MathLevel;
  stream: Stream | null;
}

// ---------------------------------------------------------------- exercises and quizzes

export interface OptionInput {
  label: string;
  correct: boolean;
}

export interface QuestionInput {
  type: QuestionType;
  prompt: string;
  points: number;
  expectedNumeric?: number | null;
  tolerance?: number | null;
  expectedText?: string | null;
  expectedExpression?: string | null;
  explanation?: string | null;
  hint?: string | null;
  options?: OptionInput[];
}

export interface Option {
  id: number;
  label: string;
  correct: boolean | null;
}

export interface Question {
  id: number;
  position: number;
  type: QuestionType;
  prompt: string;
  points: number;
  expectedNumeric: number | null;
  tolerance: number | null;
  expectedText: string | null;
  expectedExpression: string | null;
  explanation: string | null;
  hint: string | null;
  options: Option[];
}

export interface StudentQuestion {
  id: number;
  position: number;
  type: QuestionType;
  prompt: string;
  points: number;
  hint: string | null;
  options: Option[];
}

export interface ExerciseRequest {
  title: string;
  instructions?: string | null;
  difficulty: ExerciseDifficulty;
  questions: QuestionInput[];
}

export interface QuizRequest {
  title: string;
  description?: string | null;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  passingScorePct: number;
  showAnswers: AnswerVisibility;
  shuffleQuestions: boolean;
  questions: QuestionInput[];
}

export interface Exercise {
  id: number;
  lessonId: number;
  title: string;
  instructions: string | null;
  difficulty: ExerciseDifficulty;
  position: number;
  status: ContentStatus;
  reviewComment: string | null;
  locked: boolean;
  attemptCount: number;
  questions: Question[];
  updatedAt: string;
}

export interface Quiz {
  id: number;
  lessonId: number;
  title: string;
  description: string | null;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  passingScorePct: number;
  showAnswers: AnswerVisibility;
  shuffleQuestions: boolean;
  position: number;
  status: ContentStatus;
  reviewComment: string | null;
  locked: boolean;
  attemptCount: number;
  questions: Question[];
  updatedAt: string;
}

export interface ExerciseSummary {
  id: number;
  title: string;
  difficulty: ExerciseDifficulty;
  questionCount: number;
  attemptCount: number;
  lastStatus: AttemptStatus | null;
  bestScore: number | null;
  maxScore: number;
}

export interface QuizSummary {
  id: number;
  title: string;
  description: string | null;
  timeLimitMinutes: number | null;
  questionCount: number;
  maxAttempts: number;
  attemptsUsed: number;
  bestScorePct: number | null;
  passed: boolean | null;
  inProgressAttemptId: number | null;
}

export interface AttemptSummary {
  id: number;
  kind: 'EXERCISE' | 'QUIZ';
  itemId: number;
  itemTitle: string;
  lessonId: number;
  lessonTitle: string;
  attemptNumber: number;
  status: AttemptStatus;
  score: number | null;
  maxScore: number | null;
  scorePct: number | null;
  passed: boolean | null;
  submittedAt: string | null;
}

export interface ExerciseForStudent {
  id: number;
  lessonId: number;
  lessonTitle: string;
  title: string;
  instructions: string | null;
  difficulty: ExerciseDifficulty;
  questions: StudentQuestion[];
  attempts: AttemptSummary[];
}

export interface AnswerInput {
  questionId: number;
  selectedOptionIds?: number[];
  numeric?: number | null;
  text?: string | null;
}

export interface QuizAttemptStart {
  attemptId: number;
  attemptNumber: number;
  quizId: number;
  title: string;
  description: string | null;
  timeLimitMinutes: number | null;
  startedAt: string;
  deadlineAt: string | null;
  questions: StudentQuestion[];
}

export interface AnswerResult {
  questionId: number;
  answerId: number | null;
  position: number;
  type: QuestionType;
  prompt: string;
  selectedOptionIds: number[] | null;
  givenNumeric: number | null;
  givenText: string | null;
  correct: boolean | null;
  points: number | null;
  maxPoints: number;
  awaitingCorrection: boolean;
  correctorComment: string | null;
  expectedAnswer: string | null;
  explanation: string | null;
  options: Option[];
}

export interface AttemptResult {
  id: number;
  kind: 'EXERCISE' | 'QUIZ';
  itemId: number;
  itemTitle: string;
  lessonId: number;
  studentName: string;
  attemptNumber: number;
  status: AttemptStatus;
  score: number | null;
  maxScore: number | null;
  scorePct: number | null;
  passed: boolean | null;
  startedAt: string;
  submittedAt: string | null;
  answersVisible: boolean;
  answers: AnswerResult[];
}

export interface CorrectionQueueItem {
  attemptId: number;
  exerciseId: number;
  exerciseTitle: string;
  lesson: LessonContext;
  studentName: string;
  submittedAt: string;
  answersToCorrect: number;
}

// ---------------------------------------------------------------- learning

export interface Enrollment {
  id: number;
  curriculumId: number;
  curriculumTitle: string;
  curriculumThumbnailUrl: string | null;
  studentId: number;
  studentName: string;
  studentEmail: string | null;
  status: EnrollmentStatus;
  progressPercent: number;
  decisionNote: string | null;
  createdAt: string;
  activatedAt: string | null;
  decidedAt: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
}

export interface LearningCurriculum {
  outline: CurriculumOutline;
  enrollmentStatus: EnrollmentStatus | null;
  completedLessons: number;
  totalLessons: number;
  progressPercent: number;
  nextLessonId: number | null;
}

export interface LessonView {
  lesson: LessonContext;
  estimatedMinutes: number;
  version: number;
  bodyMarkdown: string;
  publishedAt: string | null;
  resources: Resource[];
  exercises: ExerciseSummary[];
  quizzes: QuizSummary[];
  previousLessonId: number | null;
  previousLessonTitle: string | null;
  nextLessonId: number | null;
  nextLessonTitle: string | null;
  /** Students: marked as read. */
  read: boolean;
  /** Students: counts towards progress. */
  mastered: boolean;
  /** Published quizzes + exercises of the lesson, and how many the student passed. */
  assessments: number;
  passedAssessments: number;
  /** Exercise series (statement and solution PDF). */
  series: Series[];
  /** Tips of the published version that students may see. */
  tips: LessonTip[];
  /** Published exam papers covering the lesson's chapter, newest first. */
  exams: ExamSummary[];
}

export interface Progress {
  curriculumId: number;
  completedLessons: number;
  totalLessons: number;
  progressPercent: number;
  curriculumCompleted: boolean;
  lessonMastered: boolean;
}

export interface CurriculumProgress {
  enrollmentId: number;
  curriculumId: number;
  title: string;
  thumbnailUrl: string | null;
  status: EnrollmentStatus;
  completedLessons: number;
  totalLessons: number;
  progressPercent: number;
  nextLessonId: number | null;
  nextLessonTitle: string | null;
}

// ---------------------------------------------------------------- dashboards

export interface Activity {
  type: 'ENROLLMENT' | 'CURRICULUM_COMPLETED' | 'LESSON_COMPLETED' | 'LESSON_OPENED';
  title: string;
  description: string;
  link: string;
  occurredAt: string;
}

export interface StudentDashboard {
  profile: UserProfile;
  activeCurricula: number;
  completedCurricula: number;
  pendingEnrollments: number;
  completedLessons: number;
  averageProgress: number;
  exercisesAttempted: number;
  quizzesTaken: number;
  averageQuizScore: number;
  enrolled: CurriculumProgress[];
  recommended: CurriculumSummary[];
  recentResults: AttemptSummary[];
  recentActivities: Activity[];
  unreadNotifications: number;
  mistakesToReview: number;
}

export interface TeacherDashboard {
  assignedLessons: number;
  publishedLessons: number;
  draftLessons: number;
  pendingLessons: number;
  rejectedLessons: number;
  emptyLessons: number;
  pendingCorrections: number;
  lessons: AssignedLesson[];
}

export interface CurriculumStat {
  curriculumId: number;
  title: string;
  enrollments: number;
}

export interface AdminStats {
  totalStudents: number;
  totalTeachers: number;
  totalAdmins: number;
  totalCurricula: number;
  publishedCurricula: number;
  totalLessons: number;
  unassignedLessons: number;
  pendingReviews: number;
  totalEnrollments: number;
  activeEnrollments: number;
  pendingEnrollments: number;
  completedEnrollments: number;
  pendingRoleRequests: number;
  topCurricula: CurriculumStat[];
}

export interface PublicStats {
  students: number;
  teachers: number;
  curricula: number;
  lessons: number;
}

// ---------------------------------------------------------------- administration

export interface Setting {
  key: string;
  value: string;
  description: string | null;
  updatedAt: string;
}

export interface AuditEntry {
  id: number;
  occurredAt: string;
  actorName: string | null;
  actorKeycloakId: string;
  action: string;
  entityType: string;
  entityId: number | null;
  details: Record<string, unknown> | null;
}

export interface Notification {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  handled: boolean;
  createdAt: string;
}

export interface ProblemDetail {
  title?: string;
  status?: number;
  detail?: string;
  errors?: Record<string, string>;
}

/** Question-by-question results of a quiz or exercise (first attempt of each student). */
export interface AssessmentStats {
  kind: 'QUIZ' | 'EXERCISE';
  id: number;
  title: string;
  lessonId: number;
  lessonTitle: string;
  students: number;
  attempts: number;
  averageFirstPct: number | null;
  passedStudents: number;
  passPct: number;
  questions: QuestionStats[];
}

export interface QuestionStats {
  id: number;
  position: number;
  type: QuestionType;
  prompt: string;
  points: number;
  answered: number;
  correct: number;
  successPct: number | null;
  averagePointsPct: number | null;
  awaitingCorrection: number;
  options: { id: number; label: string; correct: boolean; chosen: number; chosenPct: number | null }[];
}

// ---------------------------------------------------------------- error notebook and lesson questions

/** A question answered wrongly in the latest attempt at an exercise. `due`: old enough to be worth trying again. */
export interface Mistake {
  exerciseId: number;
  exerciseTitle: string;
  lessonId: number;
  lessonTitle: string;
  attemptId: number;
  answeredAt: string;
  due: boolean;
  hint: string | null;
  answer: AnswerResult;
}

export interface LessonAnswer {
  id: number;
  authorName: string;
  byTeacher: boolean;
  mine: boolean;
  canDelete: boolean;
  body: string;
  createdAt: string;
}

/** A question under a lesson. `answered`: the teacher (or an administrator) replied. */
export interface LessonQuestion {
  id: number;
  lessonId: number;
  lessonTitle: string;
  curriculumTitle: string;
  authorName: string;
  mine: boolean;
  canDelete: boolean;
  answered: boolean;
  body: string;
  createdAt: string;
  answers: LessonAnswer[];
}
