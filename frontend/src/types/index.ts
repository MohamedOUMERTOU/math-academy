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
export type ExamKind = 'NATIONAL' | 'REGIONAL' | 'CONTROL';
export type ExamSession = 'NORMAL' | 'MAKEUP';
export type ResourceType = 'PDF' | 'VIDEO' | 'DOCUMENT' | 'IMAGE' | 'LINK';
/** A lesson file: the course itself, the lesson's summary, or its mind map. */
export type ResourceRole = 'COURSE' | 'SUMMARY' | 'MIND_MAP';
export type ExerciseDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'NUMERIC' | 'TEXT' | 'EXPRESSION';
export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'GRADED' | 'EXPIRED';
export type AnswerVisibility = 'AFTER_SUBMIT' | 'AFTER_LAST_ATTEMPT' | 'NEVER';
export type ReviewDecision = 'APPROVED' | 'REJECTED';
export type ReviewKind = 'CONTENT' | 'EXERCISE' | 'QUIZ' | 'EXAM' | 'SERIES' | 'TIP';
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
  /** Teachers' content waits for an administrator (false: published as soon as it is submitted). */
  contentApprovalRequired: boolean;
  /** Students join in one click (false: an administrator approves each enrollment). */
  openEnrollment: boolean;
  chapterCount: number;
  lessonCount: number;
  createdAt: string;
  /** The programme's teacher (administrators' list only). */
  teacher: TeacherSummary | null;
}

export interface LessonNode {
  id: number;
  title: string;
  summary: string | null;
  position: number;
  estimatedMinutes: number;
  active: boolean;
  /** Has published content. */
  available: boolean;
  /** Admin view only. */
  workingStatus: ContentStatus | null;
  /** Student view only: the lesson is mastered (counts towards progress). */
  completed: boolean | null;
  /** Student view only. */
  state: LessonState | null;
}

/** MASTERED = the lesson was read and its chapter's quizzes and exercises are passed. */
export type LessonState = 'NOT_STARTED' | 'IN_PROGRESS' | 'MASTERED';

export interface CourseNode {
  id: number;
  title: string;
  description: string | null;
  position: number;
  active: boolean;
  lessons: LessonNode[];
}

/** A chapter with its courses and how many quizzes, exercises, series and tips it has (published ones for students). */
export interface ChapterNode {
  id: number;
  title: string;
  description: string | null;
  position: number;
  active: boolean;
  courses: CourseNode[];
  quizzes: number;
  exercises: number;
  series: number;
  tips: number;
}

/** A module of a semester (e.g. "Analyse") with its chapters. */
export interface ModuleNode {
  id: number;
  title: string;
  description: string | null;
  position: number;
  active: boolean;
  chapters: ChapterNode[];
}

/** One of the two semesters of a programme: its modules and how many contrôles it has. */
export interface SemesterNode {
  id: number;
  number: 1 | 2;
  modules: ModuleNode[];
  controls: number;
}

export interface CurriculumOutline {
  curriculum: CurriculumSummary;
  description: string;
  semesters: SemesterNode[];
  enrolledStudents: number;
  /** The programme's teacher (admins only). */
  teacher: TeacherSummary | null;
}

export interface CurriculumRequest {
  title: string;
  description: string;
  level: MathLevel;
  stream: Stream | null;
  price: number | null;
  featured?: boolean;
  contentApprovalRequired?: boolean;
  openEnrollment?: boolean;
}

/**
 * Where an item sits in its programme. Lesson and course fields are null for chapter items (quiz, series, tip);
 * for exam papers, `lessonTitle` holds the paper's title and the chapter is null.
 */
export interface LessonContext {
  lessonId: number | null;
  lessonTitle: string | null;
  lessonSummary: string | null;
  courseId: number | null;
  courseTitle: string | null;
  moduleId: number | null;
  moduleTitle: string | null;
  chapterId: number | null;
  chapterTitle: string | null;
  semesterId: number | null;
  semesterNumber: number | null;
  curriculumId: number;
  curriculumTitle: string;
}

export interface Assignment {
  curriculumId: number;
  teacher: TeacherSummary;
  assignedAt: string;
}

// ---------------------------------------------------------------- content

export interface Resource {
  id: number;
  contentId: number;
  title: string;
  type: ResourceType;
  role: ResourceRole;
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

/** An exercise series of a chapter: statement PDF, and a solution as a PDF and/or a video link. */
export interface ChapterSeries {
  id: number;
  chapterId: number;
  position: number;
  title: string;
  difficulty: ExerciseDifficulty;
  statementFilename: string | null;
  statementSizeBytes: number | null;
  solutionFilename: string | null;
  solutionSizeBytes: number | null;
  solutionVideoUrl: string | null;
  status: ContentStatus;
  reviewComment: string | null;
  updatedAt: string;
}

export interface SeriesRequest {
  title: string;
  difficulty: ExerciseDifficulty;
  solutionVideoUrl: string | null;
}

/** A tip ("astuce") of a chapter, in Markdown with formulas. */
export interface ChapterTip {
  id: number;
  chapterId: number;
  position: number;
  title: string;
  body: string;
  status: ContentStatus;
  reviewComment: string | null;
  updatedAt: string;
}

export interface TipRequest {
  title: string;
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
  /** Files of the course itself. */
  resources: Resource[];
  summary: Resource | null;
  mindMap: Resource | null;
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
}

/** Everything the programme's teacher writes for one chapter, with the state of each item. */
export interface ChapterWorkspace {
  chapter: LessonContext;
  description: string | null;
  lessons: AssignedLesson[];
  quizzes: Quiz[];
  exercises: Exercise[];
  series: ChapterSeries[];
  tips: ChapterTip[];
  approvalRequired: boolean;
}

/** A programme assigned to the teacher, with its tree and the state of every lesson. */
export interface AssignedCurriculum {
  curriculum: CurriculumSummary;
  assignedAt: string;
  outline: CurriculumOutline;
  lessons: AssignedLesson[];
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
  /** Contrôles only. */
  semesterNumber?: number | null;
  controlNumber?: number | null;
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
  semesterId: number | null;
  semesterNumber: number | null;
  controlNumber: number | null;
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
  /** Chapters the paper covers: it is listed on those chapters. */
  chapterIds: number[];
}

export interface ExamSummary {
  id: number;
  kind: ExamKind;
  semesterNumber: number | null;
  controlNumber: number | null;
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
  semesterNumber: number;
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
  semesterId: number | null;
  semesterNumber: number | null;
  controlNumber: number | null;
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
  chapterId: number;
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
  chapterId: number;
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
  chapterId: number;
  chapterTitle: string;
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
  chapterId: number;
  chapterTitle: string;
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
  chapterId: number;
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
  chapter: LessonContext;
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
  /** Passed quizzes and exercises per chapter (chapters with nothing passed are left out). */
  chapterResults: ChapterResult[];
  /** The programme teacher, or null when none is assigned. */
  teacher: TeacherSummary | null;
}

export interface ChapterResult {
  chapterId: number;
  quizzesPassed: number;
  exercisesPassed: number;
}

export interface LessonView {
  lesson: LessonContext;
  estimatedMinutes: number;
  version: number;
  bodyMarkdown: string;
  publishedAt: string | null;
  resources: Resource[];
  summary: Resource | null;
  mindMap: Resource | null;
  previousLessonId: number | null;
  previousLessonTitle: string | null;
  nextLessonId: number | null;
  nextLessonTitle: string | null;
  /** Students: marked as read. */
  read: boolean;
  /** Students: counts towards progress. */
  mastered: boolean;
  /** Published quizzes + exercises of the lesson's chapter, and how many the student passed. */
  assessments: number;
  passedAssessments: number;
}

/** A chapter for students: its courses and lessons, and its published quizzes, exercises, series, tips and exam papers. */
export interface ChapterView {
  chapter: LessonContext;
  description: string | null;
  courses: CourseNode[];
  quizzes: QuizSummary[];
  exercises: ExerciseSummary[];
  series: ChapterSeries[];
  tips: ChapterTip[];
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
  curricula: CurriculumSummary[];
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
  chapterId: number;
  chapterTitle: string;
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
  chapterId: number;
  chapterTitle: string;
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
