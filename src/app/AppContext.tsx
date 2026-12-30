import React, { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ScreenId } from '../layouts/AppLayout';
import {
  bootstrapPlatform,
  evaluateInstantAnswer,
  finishAndGradeAttempt,
  getCachedBootstrapSnapshot,
  getResultWithReview,
  loginAdminWithPasscode,
  persistAnswer,
  saveProfile,
  startNewAttempt,
} from '../services/api';
import {
  initTelegramApp,
  setTelegramThemeForSubject,
  triggerHaptic,
} from '../services/telegram';
import { extractDuelCodeFromUrl } from '../services/duelEngine';
import type {
  CertificateRecord,
  ExamAttempt,
  ExamGroup,
  ExamResult,
  LeaderboardEntry,
  LessonAvailability,
  OptionKey,
  StudentDashboardStats,
  StudentProfile,
  SubjectId,
  UserRole,
} from '../types';
import type { StudyLevel } from '../types/islamicLibrary';

interface AppContextValue {
  loading: boolean;
  error: string | null;
  clearError: () => void;
  currentScreen: ScreenId;
  navigate: (screen: ScreenId) => void;
  activeSubject: SubjectId;
  setActiveSubject: (subject: SubjectId) => void;
  openSubject: (subject: SubjectId) => void;
  role: UserRole;
  unreadVisitsCount: number;
  setUnreadVisitsCount: (count: number) => void;
  student: StudentProfile | null;
  groups: ExamGroup[];
  lessons: LessonAvailability[];
  results: ExamResult[];
  certificates: CertificateRecord[];
  leaderboard: LeaderboardEntry[];
  stats: StudentDashboardStats;
  selectedGroup: ExamGroup | null;
  selectGroupForDetails: (group: ExamGroup) => void;
  selectedStudyLevel: StudyLevel;
  setSelectedStudyLevel: (level: StudyLevel) => void;
  selectedLessonId: number;
  openLessonReader: (level: StudyLevel, lessonId: number) => void;
  activeAttempt: ExamAttempt | null;
  latestResult: ExamResult | null;
  selectedCertificate: CertificateRecord | null;
  openCertificate: (cert: CertificateRecord) => void;
  refreshPlatform: () => Promise<void>;
  submitStudentRegistration: (data: {
    fullName: string;
    classGroup: string;
    school: string;
  }) => Promise<void>;
  beginGroupExam: (group: ExamGroup) => Promise<void>;
  beginCustomExam: (selectedLessons: string[]) => Promise<void>;
  recordAnswer: (questionId: string, option: OptionKey) => void;
  submitExam: () => Promise<void>;
  openReviewForResult: (result: ExamResult) => Promise<void>;
  unlockAdminWithCode: (code: string) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

const EMPTY_STATS: StudentDashboardStats = {
  completedExams: 0,
  availableGroups: 0,
  bestScore: 0,
  lastScore: 0,
  averageScore: 0,
  averagePercent: 0,
  rank: null,
  totalParticipants: 0,
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialSnapshot = useMemo(() => getCachedBootstrapSnapshot(), []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentScreen, setCurrentScreen] = useState<ScreenId>(() =>
    extractDuelCodeFromUrl() ? 'duel' : 'splash',
  );
  const [activeSubject, setActiveSubjectState] = useState<SubjectId>('islamic');
  const [role, setRole] = useState<UserRole>(initialSnapshot.role);
  const [unreadVisitsCount, setUnreadVisitsCount] = useState<number>(
    initialSnapshot.unreadVisitsCount,
  );
  const [student, setStudent] = useState<StudentProfile | null>(initialSnapshot.student);
  const [groups, setGroups] = useState<ExamGroup[]>(initialSnapshot.groups);
  const [lessons, setLessons] = useState<LessonAvailability[]>(initialSnapshot.lessons);
  const [results, setResults] = useState<ExamResult[]>(initialSnapshot.results);
  const [certificates, setCertificates] = useState<CertificateRecord[]>(
    initialSnapshot.certificates,
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(
    initialSnapshot.leaderboard,
  );
  const [stats, setStats] = useState<StudentDashboardStats>(
    initialSnapshot.stats || EMPTY_STATS,
  );

  const [selectedGroup, setSelectedGroup] = useState<ExamGroup | null>(null);
  const [selectedStudyLevel, setSelectedStudyLevel] = useState<StudyLevel>(3);
  const [selectedLessonId, setSelectedLessonId] = useState<number>(1);
  const [activeAttempt, setActiveAttempt] = useState<ExamAttempt | null>(null);
  const [latestResult, setLatestResult] = useState<ExamResult | null>(null);
  const [selectedCertificate, setSelectedCertificate] = useState<CertificateRecord | null>(
    null,
  );

  const setActiveSubject = useCallback((subject: SubjectId) => {
    setActiveSubjectState(subject);
    setTelegramThemeForSubject(subject);
  }, []);

  const navigate = useCallback((screen: ScreenId) => {
    setError(null);
    startTransition(() => {
      setCurrentScreen(screen);
    });
    if (screen === 'home' || screen === 'splash') {
      setTelegramThemeForSubject('islamic');
    } else if (
      screen === 'islamic_home' ||
      screen === 'islamic_lessons' ||
      screen === 'islamic_lesson_detail' ||
      screen === 'islamic_term_exams' ||
      screen === 'islamic_bac_annals' ||
      screen === 'groups' ||
      screen === 'exam_details'
    ) {
      setActiveSubjectState('islamic');
      setTelegramThemeForSubject('islamic');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openLessonReader = useCallback(
    (level: StudyLevel, lessonId: number) => {
      setSelectedStudyLevel(level);
      setSelectedLessonId(lessonId);
      setActiveSubjectState('islamic');
      setTelegramThemeForSubject('islamic');
      navigate('islamic_lesson_detail');
    },
    [navigate],
  );

  const openSubject = useCallback(
    (_subject: SubjectId) => {
      setActiveSubject('islamic');
      triggerHaptic('light');
      navigate('islamic_home');
    },
    [navigate, setActiveSubject],
  );

  const refreshPlatform = useCallback(async () => {
    try {
      setError(null);
      const payload = await bootstrapPlatform();
      setRole(payload.role);
      setUnreadVisitsCount(payload.role === 'admin' ? payload.unreadVisitsCount : 0);
      setStudent(payload.student);
      setGroups(payload.groups);
      setLessons(payload.lessons);
      setResults(payload.results);
      setCertificates(payload.certificates);
      setLeaderboard(payload.leaderboard);
      setStats(payload.stats);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initTelegramApp();
    refreshPlatform();
    if (extractDuelCodeFromUrl()) {
      setCurrentScreen('duel');
    }
  }, [refreshPlatform]);

  const submitStudentRegistration = async (data: {
    fullName: string;
    classGroup: string;
    school: string;
  }) => {
    setError(null);
    const saved = await saveProfile(data);
    setStudent(saved);
    triggerHaptic('success');
    await refreshPlatform();
    navigate('home');
  };

  const selectGroupForDetails = (group: ExamGroup) => {
    setSelectedGroup(group);
    setActiveSubject('islamic');
    navigate('exam_details');
  };

  const beginGroupExam = async (group: ExamGroup) => {
    const isNewUnitChallenge = /^G(1[4-9]|2[0-3])$/i.test(group.code);
    if (!student && !isNewUnitChallenge) {
      setSelectedGroup(group);
      navigate('register');
      return;
    }
    try {
      setError(null);
      setActiveSubject('islamic');
      const attempt = await startNewAttempt({ isCustom: false, groupId: group.id });
      setActiveAttempt(attempt);
      triggerHaptic('medium');
      navigate('exam_active');
    } catch (err) {
      setError((err as Error).message);
      triggerHaptic('error');
    }
  };

  const beginCustomExam = async (selectedLessons: string[]) => {
    if (!student) {
      navigate('register');
      return;
    }
    try {
      setError(null);
      setActiveSubject('islamic');
      const attempt = await startNewAttempt({ isCustom: true, selectedLessons });
      setActiveAttempt(attempt);
      triggerHaptic('medium');
      navigate('exam_active');
    } catch (err) {
      setError((err as Error).message);
      triggerHaptic('error');
    }
  };

  const recordAnswer = (questionId: string, option: OptionKey) => {
    if (!activeAttempt) return;

    if (activeAttempt.feedbackMode === 'instant') {
      if (activeAttempt.revealedFeedback?.[questionId]) return;
      const currentQ = activeAttempt.questions.find((q) => q.id === questionId);
      const feedback = evaluateInstantAnswer(
        activeAttempt.id,
        questionId,
        option,
        currentQ?.code,
      );
      triggerHaptic(feedback.isCorrect ? 'success' : 'error');
      setActiveAttempt((prev) =>
        prev
          ? {
              ...prev,
              answers: { ...prev.answers, [questionId]: option },
              revealedFeedback: {
                ...(prev.revealedFeedback || {}),
                [questionId]: feedback,
              },
            }
          : null,
      );
      persistAnswer(activeAttempt.id, questionId, option).catch(() => {});
      return;
    }

    triggerHaptic('light');
    setActiveAttempt((prev) =>
      prev
        ? {
            ...prev,
            answers: { ...prev.answers, [questionId]: option },
          }
        : null,
    );
    persistAnswer(activeAttempt.id, questionId, option).catch(() => {});
  };

  const submitExam = async () => {
    if (!activeAttempt) return;
    try {
      setError(null);
      const res = await finishAndGradeAttempt(
        activeAttempt.id,
        activeAttempt.answers,
        student,
      );
      setLatestResult(res);
      setActiveAttempt(null);
      triggerHaptic('success');
      await refreshPlatform();
      navigate('result');
    } catch (err) {
      setError((err as Error).message);
      triggerHaptic('error');
    }
  };

  const openReviewForResult = async (result: ExamResult) => {
    try {
      const hydrated = await getResultWithReview(result);
      setLatestResult(hydrated);
      navigate('review');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const openCertificate = (cert: CertificateRecord) => {
    setSelectedCertificate(cert);
    navigate('certificates');
  };

  const unlockAdminWithCode = async (code: string): Promise<boolean> => {
    const ok = await loginAdminWithPasscode(code);
    if (ok) {
      await refreshPlatform();
      triggerHaptic('success');
    } else {
      triggerHaptic('error');
    }
    return ok;
  };

  return (
    <AppContext.Provider
      value={{
        loading,
        error,
        clearError: () => setError(null),
        currentScreen,
        navigate,
        activeSubject,
        setActiveSubject,
        openSubject,
        role,
        unreadVisitsCount,
        setUnreadVisitsCount,
        student,
        groups,
        lessons,
        results,
        certificates,
        leaderboard,
        stats,
        selectedGroup,
        selectGroupForDetails,
        selectedStudyLevel,
        setSelectedStudyLevel,
        selectedLessonId,
        openLessonReader,
        activeAttempt,
        latestResult,
        selectedCertificate,
        openCertificate,
        refreshPlatform,
        submitStudentRegistration,
        beginGroupExam,
        beginCustomExam,
        recordAnswer,
        submitExam,
        openReviewForResult,
        unlockAdminWithCode,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
