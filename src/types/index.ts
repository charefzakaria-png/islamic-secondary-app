export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type SubjectId = 'islamic' | 'history_geo';

export type FeedbackMode = 'deferred' | 'instant';

export type QuestionDifficulty = 'سهل' | 'متوسط' | 'متقدم' | 'تحدي';

export type QuestionType =
  | 'تعريفات ومصطلحات'
  | 'فهم واستيعاب'
  | 'تحليل'
  | 'استنتاج'
  | 'تطبيق واقعي'
  | 'أحكام وفوائد'
  | 'نصوص شرعية'
  | 'مقارنة وتمييز'
  | 'ربط الدليل بالحكم'
  | 'وجه الدلالة'
  | 'تذكر وفهم'
  | 'صح وخطأ مع التعليل'
  | 'تمييز وتصنيف'
  | 'تحليل نص شرعي'
  | 'تطبيق منهجي'
  | 'استخراج أحكام وفوائد'
  | 'ربط وتكامل'
  | 'شخصيات تاريخية'
  | 'تواريخ ومعالم'
  | 'مصطلحات ومفاهيم'
  | 'جغرافيا واقتصاد';

export type HistoryGeoCategory =
  | 'figures'
  | 'dates'
  | 'terms'
  | 'geo_economy'
  | 'comprehensive';

export type ExamCategory =
  | 'lesson'
  | 'comprehensive'
  | 'applied'
  | 'analytical'
  | 'simulation'
  | 'challenge'
  | 'figures'
  | 'dates'
  | 'terms'
  | 'geo_economy';

export type UserRole = 'student' | 'admin';

export interface SubjectDefinition {
  id: SubjectId;
  title: string;
  shortTitle: string;
  subtitle: string;
  badge: string;
  description: string;
  accentTheme: 'emerald' | 'navy_amber';
  questionCountLabel: string;
  isActive: boolean;
}

export interface HistoryGeoChallenge {
  id: string;
  code: string;
  category: HistoryGeoCategory;
  title: string;
  subtitle: string;
  description: string;
  questionCount: number;
  poolSize: number;
  durationMin: number;
  difficulty: QuestionDifficulty;
  featured?: boolean;
}

export interface InstantAnswerFeedback {
  questionId: string;
  chosenOption: OptionKey;
  correctOption: OptionKey;
  isCorrect: boolean;
  explanation: string;
  wrongOptionsNote: string;
  referenceSource: string;
  pageNumber: string;
}

export interface StudentProfile {
  id: string;
  telegramId: string;
  fullName: string;
  classGroup: string;
  school: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExamGroup {
  id: string;
  code: string;
  subject?: SubjectId;
  title: string;
  subtitle: string;
  description: string;
  category: ExamCategory;
  difficulty: QuestionDifficulty;
  durationMin: number;
  sortOrder: number;
  isPublished: boolean;
  isOpen: boolean;
  questionCount: number;
  lessons: string[];
}

export interface QuestionOption {
  key: OptionKey;
  text: string;
}

export interface QuestionRecord {
  id: string;
  code: string;
  subject?: SubjectId;
  category?: ExamCategory;
  groupId: string;
  groupCode: string;
  lessonName: string;
  questionType: QuestionType;
  questionText: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  explanation: string;
  wrongOptionsNote: string;
  difficulty: QuestionDifficulty;
  referenceSource: string;
  pageNumber: string;
  isReviewed: boolean;
}

/** Public question view during active exam — strictly omits correctOption & explanations */
export interface PublicExamQuestion {
  id: string;
  code: string;
  subject?: SubjectId;
  category?: ExamCategory;
  lessonName: string;
  questionType: QuestionType;
  questionText: string;
  options: Record<OptionKey, string>;
  difficulty: QuestionDifficulty;
}

export interface ExamAttempt {
  id: string;
  subject?: SubjectId;
  category?: ExamCategory;
  feedbackMode?: FeedbackMode;
  studentId: string;
  groupId: string | null;
  groupCode: string;
  examTitle: string;
  isCustom: boolean;
  selectedLessons: string[];
  questionIds: string[];
  questions: PublicExamQuestion[];
  answers: Record<string, OptionKey>;
  revealedFeedback?: Record<string, InstantAnswerFeedback>;
  startedAt: string;
  expiresAt: string;
  durationMin: number;
  submittedAt: string | null;
  status: 'in_progress' | 'submitted' | 'expired';
}

export interface ReviewItem {
  questionId: string;
  code: string;
  lessonName: string;
  questionType: QuestionType;
  questionText: string;
  options: Record<OptionKey, string>;
  chosenOption: OptionKey | null;
  correctOption: OptionKey;
  isCorrect: boolean;
  explanation: string;
  wrongOptionsNote: string;
  referenceSource: string;
  pageNumber: string;
}

export interface LessonStat {
  lesson: string;
  total: number;
  correct: number;
  percent: number;
}

export interface ExamResult {
  id: string;
  subject?: SubjectId;
  category?: ExamCategory;
  attemptId: string;
  studentId: string;
  studentName: string;
  studentClass: string;
  studentSchool: string;
  groupId: string | null;
  groupCode: string;
  examTitle: string;
  isCustom: boolean;
  score20: number;
  correctCount: number;
  wrongCount: number;
  totalQuestions: number;
  percentage: number;
  durationSec: number;
  weakLessons: LessonStat[];
  strongLessons: LessonStat[];
  recommendedGroupCode: string | null;
  review: ReviewItem[];
  certCode: string;
  createdAt: string;
}

export interface CertificateRecord {
  id: string;
  subject?: SubjectId;
  certCode: string;
  resultId: string;
  studentId: string;
  studentName: string;
  studentClass: string;
  schoolName: string;
  examTitle: string;
  score20: number;
  percentage: number;
  issuedAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  studentId: string;
  displayName: string;
  classGroup: string;
  bestScore20: number;
  averageScore20: number;
  completedExamsCount: number;
  attemptsCount: number;
  totalPoints: number;
  bestDurationSec: number;
  isCurrentUser?: boolean;
}

export interface StudentDashboardStats {
  completedExams: number;
  availableGroups: number;
  bestScore: number;
  lastScore: number;
  averageScore: number;
  averagePercent: number;
  rank: number | null;
  totalParticipants: number;
}

export interface LessonAvailability {
  lessonName: string;
  questionCount: number;
  memoRef: string;
}

export type AppEdition = 'v1_all' | 'v2_islamic';
export type SourcePlatform = 'telegram' | 'android_apk' | 'pwa' | 'web';

export interface PlatformVisitNotification {
  id: string;
  telegramId: string;
  accountName: string;
  telegramUsername: string;
  studentName: string;
  classGroup: string;
  source: 'telegram' | 'web';
  appEdition?: AppEdition;
  sourcePlatform?: SourcePlatform;
  isAdminVisit: boolean;
  isRead: boolean;
  visitedAt: string;
  lastSeenAt: string;
}

export interface AdminOverviewStats {
  totalStudents: number;
  totalGroups: number;
  publishedGroups: number;
  totalQuestions: number;
  totalAttempts: number;
  averageScore20: number;
  passRatePercent: number;
  totalVisits?: number;
  unreadVisitsCount?: number;
}

export interface AdminParticipantResult {
  resultId: string;
  subject?: SubjectId;
  certCode: string;
  studentId: string;
  studentName: string;
  classGroup: string;
  school: string;
  groupCode: string;
  examTitle: string;
  score20: number;
  correctCount: number;
  totalQuestions: number;
  percentage: number;
  durationSec: number;
  createdAt: string;
}

export interface SubmissionWrongAnswer {
  questionCode?: string;
  questionText: string;
  chosenText: string;
  correctText: string;
  lessonName?: string;
  explanation?: string;
}

export interface StudentSubmissionRecord {
  id: string;
  studentName: string;
  telegramId: string;
  telegramUsername: string;
  classGroup: string;
  subject: SubjectId;
  lessonOrChallenge: string;
  groupCode: string;
  correctCount: number;
  totalQuestions: number;
  score20: number;
  percentage: number;
  durationSec: number;
  wrongAnswers: SubmissionWrongAnswer[];
  isPerfectScore: boolean;
  source: 'telegram' | 'web';
  appEdition?: AppEdition;
  sourcePlatform?: SourcePlatform;
  teacherEncouragement?: string;
  teacherBadge?: string;
  encouragedAt?: string | null;
  submittedAt: string;
}

export interface AppConfigRecord {
  bacExamDate: string;
  bacExamLabel: string;
  latestVersion: string;
  v1LatestVersion: string;
  updateNotes: string;
  apkDownloadUrl: string;
  updatedAt?: string;
}

export interface TeacherEncouragementRecord {
  id: string;
  studentName: string;
  lessonOrChallenge: string;
  subject: SubjectId;
  score20: number;
  correctCount: number;
  totalQuestions: number;
  appEdition: AppEdition;
  sourcePlatform: SourcePlatform;
  teacherBadge: string;
  teacherEncouragement: string;
  encouragedAt: string;
  submittedAt: string;
}
