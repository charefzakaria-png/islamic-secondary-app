export type StudyLevel = 3 | 2 | 1;
export type StudyTerm = 1 | 2 | 3;

export interface IslamicBlock {
  title: string;
  lines: string[];
}

export interface IslamicSection {
  title: string;
  subtitle?: string;
  content: string;
}

export interface IslamicMindMapBranch {
  title: string;
  subItems: string[];
}

export interface IslamicComparisonTable {
  title: string;
  headers: string[];
  rows: string[][];
}

export interface IslamicRulingGroup {
  title: string;
  points: string[];
}

export interface IslamicQcmItem {
  question: string;
  answers: string[];
  correctIndex: number;
  hint?: string | null;
  rationale?: string | null;
}

export interface IslamicBacItem {
  year: number;
  subject: 1 | 2;
  question: string;
  answer: string;
  official: boolean;
}

export interface IslamicAssessmentItem {
  title?: string;
  question: string;
  answer: string;
}

export interface IslamicCurriculumLesson {
  id: number;
  level: StudyLevel;
  term: StudyTerm;
  title: string;
  display: string;
  key?: string;
  lesson: {
    kind: 'blocks' | 'sections';
    fullTitle?: string;
    title?: string;
    field?: string;
    subtitle?: string;
    blocks?: IslamicBlock[];
    sections?: IslamicSection[];
  };
  rulings?: IslamicRulingGroup[] | null;
  mindmapImage?: string;
  mindMapTree: IslamicMindMapBranch[];
  comparisonTables?: IslamicComparisonTable[];
  qcm?: IslamicQcmItem[] | null;
  bac?: IslamicBacItem[];
  applications?: IslamicAssessmentItem[];
  exams?: IslamicAssessmentItem[];
  youtubeUrl?: string;
  youtubeId?: string;
  youtubeTitle?: string;
  youtubeChannel?: string;
}

export type FlashcardCategory =
  | 'تعريفات'
  | 'أقسام وأنواع'
  | 'شروط وأركان'
  | 'وسائل وأسباب'
  | 'آثار ومقاصد'
  | 'أدلة وشواهد'
  | 'مقارنات ومنهجية'
  | 'أحكام وفوائد';

export interface IslamicFlashcard {
  lessonId?: number;
  lessonTitle?: string;
  category?: FlashcardCategory;
  question: string;
  answer: string;
}

export interface IslamicReviewCard {
  lessonId?: number;
  lessonTitle: string;
  taarifat?: string;
  dalil?: string;
  coreElements?: string;
  effectsAndMaqasid?: string;
  distinctionsAndTips?: string;
  ahkam?: string;
  fawaid?: string;
}

export interface IslamicStudyExtras {
  flashcards: Record<'1' | '2' | '3', IslamicFlashcard[]>;
  review: Record<'1' | '2' | '3', IslamicReviewCard[]>;
  comprehensiveQuiz: IslamicQcmItem[];
}

export interface IslamicTermExamQuestion {
  id: string;
  prompt: string;
  points: string;
  modelAnswer: string;
}

export interface IslamicTermExamPart {
  partTitle: string;
  supportText?: string;
  supportType?: 'quran' | 'hadith' | 'situation';
  supportRef?: string;
  questions: IslamicTermExamQuestion[];
}

export interface IslamicTermExamPaper {
  id: string;
  level: StudyLevel;
  term: StudyTerm;
  kind: 'fard' | 'ikhtibar';
  title: string;
  subtitle: string;
  duration: string;
  unitsCovered: string[];
  parts: IslamicTermExamPart[];
  methodologyTip: string;
}

export interface OfficialBacYearGallery {
  year: number;
  label: string;
  s1: string[];
  s1Key: string[];
  s2: string[];
  s2Key: string[];
}

export interface MockBacExamGallery {
  id: number;
  place: string;
  school: string;
  s1: string[];
  s2: string[];
  key: string[];
}

export interface IslamicBacImageGallery {
  official: OfficialBacYearGallery[];
  mockExams: MockBacExamGallery[];
  mockSeries: MockBacExamGallery[];
}
