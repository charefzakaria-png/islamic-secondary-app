import { INITIAL_EXAM_GROUPS } from '../data/groups';
import { ALL_INITIAL_QUESTIONS } from '../data/questions';
import { APP_EDITION, detectSourcePlatform } from './appPlatform';
import {
  clearAdminSessionPin,
  setAdminSessionPin,
} from './appConfigAndEncouragement';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import type {
  AdminOverviewStats,
  AdminParticipantResult,
  CertificateRecord,
  ExamAttempt,
  ExamGroup,
  ExamResult,
  InstantAnswerFeedback,
  LeaderboardEntry,
  LessonAvailability,
  LessonStat,
  OptionKey,
  PlatformVisitNotification,
  QuestionRecord,
  ReviewItem,
  StudentDashboardStats,
  StudentProfile,
  UserRole,
} from '../types';
import { recordQuestionAnswered } from './dailyStreak';
import { addMistakesFromReview } from './mistakesBank';
import {
  getSavedStudentIdentity,
  recordStudentSubmission,
} from './studentSubmissions';
import { getTelegramContext } from './telegram';

const SESSION_TOKEN_KEY = 'bac_islamiya_jwt';
const LOCAL_DB_KEY = 'bac_islamiya_local_db_v1';
const BOOTSTRAP_CACHE_KEY = 'islamic_secondary_bootstrap_swr_v1';
const SCHOOL_DEFAULT = '';

interface LocalDatabase {
  students: Record<string, StudentProfile>;
  groups: ExamGroup[];
  questions: QuestionRecord[];
  attempts: Record<string, ExamAttempt>;
  results: ExamResult[];
  certificates: CertificateRecord[];
  adminTelegramIds: string[];
  visits: PlatformVisitNotification[];
}

function isInstantIslamicGroupCode(code?: string | null): boolean {
  return Boolean(code && /^G(1[4-9]|2[0-3])$/i.test(code.trim()));
}

function hydrateBundledLocalDb(parsed: LocalDatabase): LocalDatabase {
  const existingGroupCodes = new Set(parsed.groups.map((g) => g.code));
  const existingQuestionCodes = new Set(parsed.questions.map((q) => q.code));
  let mutated = false;

  for (const grp of INITIAL_EXAM_GROUPS) {
    if (!existingGroupCodes.has(grp.code)) {
      parsed.groups.push({ ...grp });
      existingGroupCodes.add(grp.code);
      mutated = true;
    }
  }

  for (const q of ALL_INITIAL_QUESTIONS) {
    if (!existingQuestionCodes.has(q.code)) {
      parsed.questions.push({ ...q });
      existingQuestionCodes.add(q.code);
      mutated = true;
    }
  }

  const hydrated: LocalDatabase = {
    ...parsed,
    visits: Array.isArray(parsed.visits) ? parsed.visits : [],
  };
  if (mutated) {
    saveLocalDb(hydrated);
  }
  return hydrated;
}

function loadLocalDb(): LocalDatabase {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalDatabase;
      if (parsed && Array.isArray(parsed.groups) && Array.isArray(parsed.questions)) {
        return hydrateBundledLocalDb(parsed);
      }
    }
  } catch {
    // إعادة التهيئة عند تلف التخزين المحلي
  }

  const initial: LocalDatabase = {
    students: {},
    groups: INITIAL_EXAM_GROUPS.map((g) => ({ ...g })),
    questions: ALL_INITIAL_QUESTIONS.map((q) => ({ ...q })),
    attempts: {},
    results: [],
    certificates: [],
    adminTelegramIds: [],
    visits: [],
  };
  saveLocalDb(initial);
  return initial;
}

const VISIT_DEDUP_WINDOW_MS = 10 * 60 * 1000;

function recordLocalVisit(
  db: LocalDatabase,
  params: {
    telegramId: string;
    accountName: string;
    telegramUsername?: string;
    studentName?: string;
    classGroup?: string;
    source: 'telegram' | 'web';
    isAdminVisit: boolean;
  },
): void {
  const now = new Date().toISOString();
  const nowMs = Date.now();
  const list = Array.isArray(db.visits) ? db.visits : [];
  const existing = list.find(
    (v) =>
      v.telegramId === params.telegramId &&
      nowMs - new Date(v.visitedAt).getTime() <= VISIT_DEDUP_WINDOW_MS,
  );

  if (existing) {
    existing.accountName = params.accountName || existing.accountName;
    existing.telegramUsername = params.telegramUsername ?? existing.telegramUsername;
    existing.studentName = params.studentName ?? existing.studentName;
    existing.classGroup = params.classGroup ?? existing.classGroup;
    existing.isAdminVisit = params.isAdminVisit;
    existing.lastSeenAt = now;
  } else {
    list.unshift({
      id: `visit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      telegramId: params.telegramId,
      accountName: params.accountName || 'زائر للمنصة',
      telegramUsername: (params.telegramUsername || '').replace(/^@/, ''),
      studentName: params.studentName || '',
      classGroup: params.classGroup || '',
      source: params.source,
      appEdition: APP_EDITION,
      sourcePlatform: detectSourcePlatform(),
      isAdminVisit: params.isAdminVisit,
      isRead: params.isAdminVisit,
      visitedAt: now,
      lastSeenAt: now,
    });
    if (list.length > 200) list.length = 200;
  }

  db.visits = list;
  saveLocalDb(db);
}

function trackWebVisitRemote(params: {
  visitorId: string;
  accountName: string;
  studentName?: string;
  classGroup?: string;
}): void {
  if (!isSupabaseConfigured || typeof fetch !== 'function') return;
  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  if (!baseUrl || !anonKey) return;

  void fetch(`${baseUrl}/functions/v1/track-visit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
    },
    body: JSON.stringify({
      ...params,
      appEdition: APP_EDITION,
      sourcePlatform: detectSourcePlatform(),
    }),
  }).catch(() => {
    // تتبع صامت غير معطّل لواجهة المنصة
  });
}

function saveLocalDb(db: LocalDatabase): void {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  } catch {
    // تجاهل امتلاء التخزين إن وجد
  }
}

async function callEdgeFunction<T>(
  fnName: string,
  payload: Record<string, unknown>,
): Promise<T> {
  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  const token = localStorage.getItem(SESSION_TOKEN_KEY) || '';

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(`${baseUrl}/functions/v1/${fnName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await res.json();
    if (!res.ok || data.status === 'error') {
      throw new Error(data.message || 'تعذر الاتصال بالخادم');
    }
    return data as T;
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw new Error('انتهت مهلة الاتصال بالخادم، يرجى المحاولة مجدداً');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

function computeLessonsAvailability(
  groups: ExamGroup[],
  questions: QuestionRecord[],
): LessonAvailability[] {
  const publishedIds = new Set(groups.filter((g) => g.isPublished).map((g) => g.id));
  const map = new Map<string, { count: number; ref: string }>();

  for (const q of questions) {
    if (!q.isReviewed || !publishedIds.has(q.groupId)) continue;
    const prev = map.get(q.lessonName);
    if (prev) {
      prev.count += 1;
    } else {
      map.set(q.lessonName, {
        count: 1,
        ref: q.referenceSource || 'مذكرات السنة الثالثة ثانوي – المقطع الأول',
      });
    }
  }

  return Array.from(map.entries()).map(([lessonName, info]) => ({
    lessonName,
    questionCount: info.count,
    memoRef: info.ref,
  }));
}

function buildLeaderboardFromResults(
  results: ExamResult[],
  studentsMap: Record<string, StudentProfile>,
  currentStudentId?: string,
): LeaderboardEntry[] {
  const byStudent = new Map<
    string,
    {
      name: string;
      classGroup: string;
      bestScore: number;
      sumScore: number;
      attempts: number;
      distinctExams: Set<string>;
      bestDuration: number;
    }
  >();

  for (const r of results) {
    const st = studentsMap[r.studentId];
    const displayName = st?.fullName || r.studentName || 'تلميذ مجتهد';
    const classGroup = st?.classGroup || r.studentClass || '3 ثانوي';
    const examKey = r.groupId || r.examTitle;

    const existing = byStudent.get(r.studentId);
    if (!existing) {
      byStudent.set(r.studentId, {
        name: displayName,
        classGroup,
        bestScore: r.score20,
        sumScore: r.score20,
        attempts: 1,
        distinctExams: new Set([examKey]),
        bestDuration: r.durationSec,
      });
    } else {
      existing.attempts += 1;
      existing.sumScore += r.score20;
      existing.distinctExams.add(examKey);
      if (
        r.score20 > existing.bestScore ||
        (r.score20 === existing.bestScore && r.durationSec < existing.bestDuration)
      ) {
        existing.bestScore = r.score20;
        existing.bestDuration = r.durationSec;
      }
    }
  }

  const entries: LeaderboardEntry[] = Array.from(byStudent.entries()).map(
    ([studentId, info]) => ({
      rank: 0,
      studentId,
      displayName: info.name,
      classGroup: info.classGroup,
      bestScore20: Number(info.bestScore.toFixed(2)),
      averageScore20: Number((info.sumScore / info.attempts).toFixed(2)),
      completedExamsCount: info.distinctExams.size,
      attemptsCount: info.attempts,
      totalPoints: Number(info.sumScore.toFixed(2)),
      bestDurationSec: info.bestDuration,
      isCurrentUser: studentId === currentStudentId,
    }),
  );

  entries.sort((a, b) => {
    if (b.bestScore20 !== a.bestScore20) return b.bestScore20 - a.bestScore20;
    if (b.averageScore20 !== a.averageScore20) return b.averageScore20 - a.averageScore20;
    return a.bestDurationSec - b.bestDurationSec;
  });

  entries.forEach((entry, idx) => {
    entry.rank = idx + 1;
  });

  return entries;
}

export interface BootstrapPayload {
  role: UserRole;
  student: StudentProfile | null;
  groups: ExamGroup[];
  lessons: LessonAvailability[];
  results: ExamResult[];
  certificates: CertificateRecord[];
  leaderboard: LeaderboardEntry[];
  stats: StudentDashboardStats;
  unreadVisitsCount: number;
}

function saveBootstrapCache(payload: BootstrapPayload): void {
  try {
    localStorage.setItem(BOOTSTRAP_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // تجاهل امتلاء التخزين المحلي
  }
}

export function getCachedBootstrapSnapshot(): BootstrapPayload {
  try {
    const raw = localStorage.getItem(BOOTSTRAP_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BootstrapPayload;
      if (parsed && Array.isArray(parsed.groups) && parsed.groups.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback آمن إلى الحالة الافتراضية المحلية
  }

  const publishedGroups = INITIAL_EXAM_GROUPS.filter((g) => g.isPublished)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((g) => ({ ...g, subject: 'islamic' as const }));

  return {
    role: 'student',
    student: null,
    groups: publishedGroups,
    lessons: [],
    results: [],
    certificates: [],
    leaderboard: [],
    stats: {
      completedExams: 0,
      availableGroups: publishedGroups.length,
      bestScore: 0,
      lastScore: 0,
      averageScore: 0,
      averagePercent: 0,
      rank: null,
      totalParticipants: 0,
    },
    unreadVisitsCount: 0,
  };
}

export async function bootstrapPlatform(): Promise<BootstrapPayload> {
  const tg = getTelegramContext();

  if (isSupabaseConfigured && tg.initData) {
    const authRes = await callEdgeFunction<{
      token: string;
      role: UserRole;
      student: any;
      unreadVisitsCount?: number;
    }>('auth-telegram', {
      initData: tg.initData,
      appEdition: APP_EDITION,
      sourcePlatform: detectSourcePlatform(),
    });

    localStorage.setItem(SESSION_TOKEN_KEY, authRes.token);

    const data = await callEdgeFunction<{
      role: UserRole;
      student: any;
      groups: any[];
      questionMeta: any[];
      results: any[];
      certificates: any[];
      leaderboard: any[];
    }>('student-api', { action: 'bootstrap' });

    const student: StudentProfile | null = data.student
      ? {
          id: data.student.id,
          telegramId: data.student.telegram_id,
          fullName: data.student.full_name,
          classGroup: data.student.class_group,
          school: data.student.school,
          createdAt: data.student.created_at,
          updatedAt: data.student.updated_at,
        }
      : null;

    const groups: ExamGroup[] = (data.groups || []).map((g) => {
      const qForGroup = (data.questionMeta || []).filter((q) => q.group_id === g.id);
      const lessons = Array.from(new Set(qForGroup.map((q) => q.lesson_name)));
      return {
        id: g.id,
        code: g.code,
        subject: g.subject === 'history_geo' ? 'history_geo' : 'islamic',
        title: g.title,
        subtitle: g.subtitle || '',
        description: g.description || '',
        category: g.category,
        difficulty: g.difficulty,
        durationMin: g.duration_min,
        sortOrder: g.sort_order,
        isPublished: g.is_published,
        isOpen: g.is_open,
        questionCount: qForGroup.length || 20,
        lessons,
      };
    });

    const cloudGroupCodes = new Set(groups.map((g) => g.code));
    for (const bundled of INITIAL_EXAM_GROUPS) {
      if (bundled.isPublished && !cloudGroupCodes.has(bundled.code)) {
        groups.push({ ...bundled, subject: 'islamic' });
        cloudGroupCodes.add(bundled.code);
      }
    }
    groups.sort((a, b) => a.sortOrder - b.sortOrder);

    const lessonMap = new Map<string, { count: number; ref: string }>();
    for (const q of data.questionMeta || []) {
      const prev = lessonMap.get(q.lesson_name);
      if (prev) prev.count += 1;
      else lessonMap.set(q.lesson_name, { count: 1, ref: q.reference_source || '' });
    }
    for (const q of ALL_INITIAL_QUESTIONS) {
      if (isInstantIslamicGroupCode(q.groupCode) && q.isReviewed) {
        const prev = lessonMap.get(q.lessonName);
        if (prev) prev.count += 1;
        else lessonMap.set(q.lessonName, { count: 1, ref: q.referenceSource || '' });
      }
    }
    const lessons: LessonAvailability[] = Array.from(lessonMap.entries()).map(
      ([lessonName, info]) => ({
        lessonName,
        questionCount: info.count,
        memoRef: info.ref,
      }),
    );

    const results: ExamResult[] = (data.results || []).map((r) => {
      const subject = r.subject === 'history_geo' ? ('history_geo' as const) : ('islamic' as const);
      const grpCode =
        groups.find((g) => g.id === r.group_id)?.code ||
        (subject === 'history_geo' ? 'HG-COMP' : 'CUSTOM');
      const hgCategory =
        subject === 'history_geo'
          ? r.exam_title?.includes('الشخصيات')
            ? 'figures'
            : r.exam_title?.includes('التواريخ')
              ? 'dates'
              : r.exam_title?.includes('المصطلحات')
                ? 'terms'
                : r.exam_title?.includes('الجغرافيا')
                  ? 'geo_economy'
                  : 'comprehensive'
          : undefined;
      return {
        id: r.id,
        subject,
        category: hgCategory,
        attemptId: r.attempt_id,
        studentId: r.student_id,
        studentName: student?.fullName || '',
        studentClass: student?.classGroup || '',
        studentSchool: student?.school || SCHOOL_DEFAULT,
        groupId: r.group_id,
        groupCode: grpCode,
        examTitle: r.exam_title,
        isCustom: !r.group_id,
        score20: Number(r.score_20),
        correctCount: r.correct_count,
        wrongCount: r.wrong_count,
        totalQuestions: r.total_questions,
        percentage: r.percentage,
        durationSec: r.duration_sec,
        weakLessons: r.weak_lessons || [],
        strongLessons: [],
        recommendedGroupCode: null,
        review: [],
        certCode: r.certificates?.[0]?.cert_code || r.certificates?.cert_code || '',
        createdAt: r.created_at,
      };
    });

    const certificates: CertificateRecord[] = (data.certificates || []).map((c) => ({
      id: c.id,
      subject: c.subject === 'history_geo' ? ('history_geo' as const) : ('islamic' as const),
      certCode: c.cert_code,
      resultId: c.result_id,
      studentId: c.student_id,
      studentName: student?.fullName || '',
      studentClass: student?.classGroup || '',
      schoolName: student?.school || SCHOOL_DEFAULT,
      examTitle:
        c.results?.exam_title ||
        (c.subject === 'history_geo' ? 'تحدي التاريخ والجغرافيا' : 'اختبار العلوم الإسلامية'),
      score20: Number(c.results?.score_20 ?? 0),
      percentage: Number(c.results?.percentage ?? 0),
      issuedAt: c.issued_at,
    }));

    const leaderboard: LeaderboardEntry[] = (data.leaderboard || []).map(
      (row, idx) => ({
        rank: idx + 1,
        studentId: row.student_id,
        displayName: row.display_name,
        classGroup: row.class_group,
        bestScore20: Number(row.best_score_20),
        averageScore20: Number(row.average_score_20),
        completedExamsCount: Number(row.completed_exams_count),
        attemptsCount: Number(row.attempts_count),
        totalPoints: Number(row.total_points),
        bestDurationSec: Number(row.best_duration_sec),
        isCurrentUser: row.student_id === student?.id,
      }),
    );

    const islamicResults = results.filter((r) => (r.subject || 'islamic') === 'islamic');
    const localDbForBundled = loadLocalDb();
    const localBundledResults = localDbForBundled.results.filter(
      (r) => r.attemptId.startsWith('local-att-'),
    );
    const localBundledCerts = localDbForBundled.certificates.filter((c) =>
      localBundledResults.some((r) => r.id === c.resultId),
    );
    const stats = computeDashboardStats(
      student,
      groups,
      [...islamicResults, ...localBundledResults],
      leaderboard,
    );
    const seenResultAttempts = new Set(islamicResults.map((r) => r.attemptId));
    const mergedResults = [
      ...islamicResults,
      ...localBundledResults.filter((r) => !seenResultAttempts.has(r.attemptId)),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const islamicCerts = certificates.filter((c) => (c.subject || 'islamic') === 'islamic');
    const seenCertCodes = new Set(islamicCerts.map((c) => c.certCode));
    const mergedCerts = [
      ...islamicCerts,
      ...localBundledCerts.filter((c) => !seenCertCodes.has(c.certCode)),
    ].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));

    const remotePayload: BootstrapPayload = {
      role: data.role,
      student,
      groups: groups.map((g) => ({ ...g, subject: 'islamic' as const })),
      lessons,
      results: mergedResults,
      certificates: mergedCerts,
      leaderboard,
      stats,
      unreadVisitsCount: data.role === 'admin' ? Number(authRes.unreadVisitsCount || 0) : 0,
    };
    saveBootstrapCache(remotePayload);
    return remotePayload;
  }

  const db = loadLocalDb();
  const student = db.students[tg.telegramId] || null;
  const role: UserRole = db.adminTelegramIds.includes(tg.telegramId) ? 'admin' : 'student';

  const accountDisplayName =
    tg.suggestedName ||
    (tg.username ? `@${tg.username}` : '') ||
    student?.fullName ||
    (tg.isTelegram ? `مستخدم تيليغرام #${tg.telegramId}` : 'زائر عبر المتصفح');

  recordLocalVisit(db, {
    telegramId: tg.telegramId,
    accountName: accountDisplayName,
    telegramUsername: tg.username || '',
    studentName: student?.fullName || '',
    classGroup: student?.classGroup || '',
    source: tg.isTelegram ? 'telegram' : 'web',
    isAdminVisit: role === 'admin',
  });

  if (!tg.isTelegram && role !== 'admin') {
    trackWebVisitRemote({
      visitorId: tg.telegramId,
      accountName: accountDisplayName,
      studentName: student?.fullName || '',
      classGroup: student?.classGroup || '',
    });
  }
  const publishedGroups = db.groups
    .filter((g) => g.isPublished)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((g) => ({ ...g, subject: 'islamic' as const }));
  const lessons = computeLessonsAvailability(db.groups, db.questions);
  const studentResults = student
    ? db.results
        .filter((r) => r.studentId === student.id)
        .map((r) => ({ ...r, subject: 'islamic' as const }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];
  const studentCerts = student
    ? db.certificates
        .filter((c) => c.studentId === student.id)
        .map((c) => ({ ...c, subject: 'islamic' as const }))
        .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))
    : [];

  const studentsById: Record<string, StudentProfile> = {};
  Object.values(db.students).forEach((s) => {
    studentsById[s.id] = s;
  });

  const leaderboard = buildLeaderboardFromResults(db.results, studentsById, student?.id);
  const stats = computeDashboardStats(student, publishedGroups, studentResults, leaderboard);

  const unreadLocalVisits =
    role === 'admin'
      ? (db.visits || []).filter((v) => !v.isRead && !v.isAdminVisit).length
      : 0;

  const localPayload: BootstrapPayload = {
    role,
    student,
    groups: publishedGroups,
    lessons,
    results: studentResults,
    certificates: studentCerts,
    leaderboard,
    stats,
    unreadVisitsCount: unreadLocalVisits,
  };
  saveBootstrapCache(localPayload);
  return localPayload;
}

function computeDashboardStats(
  student: StudentProfile | null,
  groups: ExamGroup[],
  results: ExamResult[],
  leaderboard: LeaderboardEntry[],
): StudentDashboardStats {
  if (!student || results.length === 0) {
    return {
      completedExams: 0,
      availableGroups: groups.length,
      bestScore: 0,
      lastScore: 0,
      averageScore: 0,
      averagePercent: 0,
      rank: null,
      totalParticipants: leaderboard.length,
    };
  }

  const bestScore = Math.max(...results.map((r) => r.score20));
  const lastScore = results[0].score20;
  const sum = results.reduce((acc, r) => acc + r.score20, 0);
  const averageScore = Number((sum / results.length).toFixed(2));
  const averagePercent = Math.round((averageScore / 20) * 100);
  const myRank = leaderboard.find((l) => l.studentId === student.id)?.rank ?? null;

  return {
    completedExams: results.length,
    availableGroups: groups.length,
    bestScore,
    lastScore,
    averageScore,
    averagePercent,
    rank: myRank,
    totalParticipants: leaderboard.length,
  };
}

export async function saveProfile(input: {
  fullName: string;
  classGroup: string;
  school: string;
}): Promise<StudentProfile> {
  const tg = getTelegramContext();

  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY)) {
    const res = await callEdgeFunction<{ student: any; token: string }>('student-api', {
      action: 'update_profile',
      ...input,
    });
    if (res.token) localStorage.setItem(SESSION_TOKEN_KEY, res.token);
    return {
      id: res.student.id,
      telegramId: res.student.telegram_id,
      fullName: res.student.full_name,
      classGroup: res.student.class_group,
      school: res.student.school,
      createdAt: res.student.created_at,
      updatedAt: res.student.updated_at,
    };
  }

  const db = loadLocalDb();
  const now = new Date().toISOString();
  const existing = db.students[tg.telegramId];
  const profile: StudentProfile = {
    id: existing?.id || `stu-${Date.now()}`,
    telegramId: tg.telegramId,
    fullName: input.fullName.trim(),
    classGroup: input.classGroup.trim(),
    school: input.school.trim() || SCHOOL_DEFAULT,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  db.students[tg.telegramId] = profile;
  recordLocalVisit(db, {
    telegramId: tg.telegramId,
    accountName: tg.suggestedName || profile.fullName,
    telegramUsername: tg.username || '',
    studentName: profile.fullName,
    classGroup: profile.classGroup,
    source: tg.isTelegram ? 'telegram' : 'web',
    isAdminVisit: db.adminTelegramIds.includes(tg.telegramId),
  });
  if (!tg.isTelegram && !db.adminTelegramIds.includes(tg.telegramId)) {
    trackWebVisitRemote({
      visitorId: tg.telegramId,
      accountName: profile.fullName,
      studentName: profile.fullName,
      classGroup: profile.classGroup,
    });
  }
  saveLocalDb(db);
  return profile;
}

export function evaluateInstantAnswer(
  attemptId: string,
  questionId: string,
  selectedOption: OptionKey,
  questionCode?: string,
): InstantAnswerFeedback {
  const fromIslamic =
    loadLocalDb().questions.find(
      (item) => item.id === questionId || (questionCode ? item.code === questionCode : false),
    ) ||
    ALL_INITIAL_QUESTIONS.find(
      (item) => item.id === questionId || (questionCode ? item.code === questionCode : false),
    );

  if (!fromIslamic) {
    throw new Error('تعذر العثور على السؤال المطلوب للتصحيح');
  }

  const feedback: InstantAnswerFeedback = {
    questionId,
    chosenOption: selectedOption,
    correctOption: fromIslamic.correctOption,
    isCorrect: selectedOption === fromIslamic.correctOption,
    explanation: fromIslamic.explanation,
    wrongOptionsNote: fromIslamic.wrongOptionsNote,
    referenceSource: fromIslamic.referenceSource,
    pageNumber: fromIslamic.pageNumber,
  };

  const db = loadLocalDb();
  const attempt = db.attempts[attemptId];
  if (attempt && attempt.status === 'in_progress') {
    attempt.answers[questionId] = selectedOption;
    attempt.revealedFeedback = {
      ...(attempt.revealedFeedback || {}),
      [questionId]: feedback,
    };
    saveLocalDb(db);
  }

  return feedback;
}

export async function startNewAttempt(params: {
  isCustom: boolean;
  groupId?: string | null;
  selectedLessons?: string[];
}): Promise<ExamAttempt> {
  const tg = getTelegramContext();
  const isLocalBundledGroup =
    !params.isCustom &&
    typeof params.groupId === 'string' &&
    params.groupId.startsWith('group-');

  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY) && !isLocalBundledGroup) {
    const res = await callEdgeFunction<{ attempt: ExamAttempt }>('start-attempt', params);
    return {
      ...res.attempt,
      subject: 'islamic',
      feedbackMode: 'deferred',
      answers: {},
      submittedAt: null,
    };
  }

  const db = loadLocalDb();
  const student = db.students[tg.telegramId];
  const matchedGroup = !params.isCustom
    ? db.groups.find((g) => g.id === params.groupId)
    : undefined;
  const allowQuickIdentity = Boolean(
    matchedGroup && isInstantIslamicGroupCode(matchedGroup.code),
  );
  if (!student && !allowQuickIdentity) {
    throw new Error('يرجى تسجيل بياناتك أولاً قبل بدء الاختبار');
  }

  let examTitle = '';
  let groupCode = 'CUSTOM';
  let durationMin = 20;
  let picked: QuestionRecord[] = [];

  if (!params.isCustom) {
    const group = matchedGroup;
    if (!group) throw new Error('المجموعة المطلوبة غير موجودة');
    if (!group.isPublished || !group.isOpen) {
      throw new Error('هذا الاختبار مغلق حالياً من طرف الأستاذ');
    }
    examTitle = group.title;
    groupCode = group.code;
    durationMin = group.durationMin;
    picked = db.questions.filter((q) => q.groupId === group.id && q.isReviewed);
    const minRequired = Math.min(group.questionCount || 10, 10);
    if (picked.length < minRequired) {
      throw new Error(`لم يكتمل نصاب هذا الاختبار (${minRequired} أسئلة على الأقل) بعد`);
    }
  } else {
    const selected = params.selectedLessons || [];
    if (selected.length === 0) {
      throw new Error('اختر درساً واحداً على الأقل لتوليد الاختبار المخصص');
    }
    const publishedIds = new Set(db.groups.filter((g) => g.isPublished).map((g) => g.id));
    const pool = db.questions.filter(
      (q) =>
        q.isReviewed &&
        publishedIds.has(q.groupId) &&
        selected.includes(q.lessonName),
    );
    if (pool.length === 0) {
      throw new Error('لا توجد أسئلة متاحة للدروس المحددة');
    }
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    picked = shuffled.slice(0, 20);
    examTitle =
      selected.length === 1
        ? `اختبار مخصص: ${selected[0]}`
        : `اختبار مخصص شامل (${selected.length} دروس مختارة)`;
  }

  const startedAt = new Date();
  const expiresAt = new Date(startedAt.getTime() + durationMin * 60 * 1000);
  const useInstantFeedback = isInstantIslamicGroupCode(groupCode);

  const attempt: ExamAttempt = {
    id: `${isLocalBundledGroup ? 'local-att' : 'att'}-${Date.now()}`,
    subject: 'islamic',
    feedbackMode: useInstantFeedback ? 'instant' : 'deferred',
    studentId: student?.id || `guest-${tg.telegramId}`,
    groupId: params.isCustom ? null : params.groupId || null,
    groupCode,
    examTitle,
    isCustom: params.isCustom,
    selectedLessons: params.selectedLessons || [],
    questionIds: picked.map((q) => q.id),
    questions: picked.map((q) => ({
      id: q.id,
      code: q.code,
      lessonName: q.lessonName,
      questionType: q.questionType,
      questionText: q.questionText,
      options: { ...q.options },
      difficulty: q.difficulty,
    })),
    answers: {},
    revealedFeedback: useInstantFeedback ? {} : undefined,
    startedAt: startedAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
    durationMin,
    submittedAt: null,
    status: 'in_progress',
  };

  db.attempts[attempt.id] = attempt;
  saveLocalDb(db);
  return attempt;
}

export async function persistAnswer(
  attemptId: string,
  questionId: string,
  selectedOption: OptionKey,
): Promise<void> {
  if (
    isSupabaseConfigured &&
    localStorage.getItem(SESSION_TOKEN_KEY) &&
    !attemptId.startsWith('local-att-')
  ) {
    await callEdgeFunction('save-answer', { attemptId, questionId, selectedOption });
    return;
  }

  const db = loadLocalDb();
  const att = db.attempts[attemptId];
  if (!att || att.status !== 'in_progress') return;
  att.answers[questionId] = selectedOption;
  saveLocalDb(db);
}

export async function finishAndGradeAttempt(
  attemptId: string,
  answers: Record<string, OptionKey>,
  currentStudent: StudentProfile | null = null,
): Promise<ExamResult> {
  const tg = getTelegramContext();

  if (
    isSupabaseConfigured &&
    localStorage.getItem(SESSION_TOKEN_KEY) &&
    !attemptId.startsWith('local-att-')
  ) {
    const res = await callEdgeFunction<{ result: any }>('submit-attempt', {
      attemptId,
      answers,
    });
    const r = res.result;
    const subject = r.subject === 'history_geo' ? ('history_geo' as const) : ('islamic' as const);
    const graded: ExamResult = {
      id: r.id,
      subject,
      category:
        subject === 'history_geo'
          ? r.exam_title?.includes('الشخصيات')
            ? 'figures'
            : r.exam_title?.includes('التواريخ')
              ? 'dates'
              : r.exam_title?.includes('المصطلحات')
                ? 'terms'
                : r.exam_title?.includes('الجغرافيا')
                  ? 'geo_economy'
                  : 'comprehensive'
          : undefined,
      attemptId: r.attempt_id,
      studentId: r.student_id,
      studentName: r.studentName || '',
      studentClass: r.studentClass || '',
      studentSchool: r.studentSchool || SCHOOL_DEFAULT,
      groupId: r.group_id,
      groupCode: r.groupCode || (subject === 'history_geo' ? 'HG-COMP' : 'CUSTOM'),
      examTitle: r.exam_title,
      isCustom: !r.group_id,
      score20: Number(r.score_20),
      correctCount: r.correct_count,
      wrongCount: r.wrong_count,
      totalQuestions: r.total_questions,
      percentage: r.percentage,
      durationSec: r.duration_sec,
      weakLessons: r.weakLessons || r.weak_lessons || [],
      strongLessons: r.strongLessons || [],
      recommendedGroupCode: r.recommendedGroupCode || null,
      review: r.review || [],
      certCode: r.certCode || '',
      createdAt: r.created_at,
    };

    addMistakesFromReview(graded.subject || 'islamic', graded.review || []);
    recordQuestionAnswered(graded.totalQuestions);
    recordStudentSubmission({
      id: `sub-${graded.attemptId}`,
      studentProfile: currentStudent,
      studentName: graded.studentName,
      classGroup: graded.studentClass,
      subject: graded.subject || 'islamic',
      lessonOrChallenge: graded.examTitle,
      groupCode: graded.groupCode,
      correctCount: graded.correctCount,
      totalQuestions: graded.totalQuestions,
      score20: graded.score20,
      percentage: graded.percentage,
      durationSec: graded.durationSec,
      wrongAnswers: (graded.review || [])
        .filter((item) => !item.isCorrect)
        .map((item) => ({
          questionCode: item.code,
          questionText: item.questionText,
          chosenText: item.chosenOption ? item.options[item.chosenOption] : 'لم يُجب',
          correctText: item.options[item.correctOption],
          lessonName: item.lessonName,
          explanation: item.explanation,
        })),
      submittedAt: graded.createdAt,
    });

    return graded;
  }

  const db = loadLocalDb();
  const attempt = db.attempts[attemptId];
  if (!attempt) throw new Error('المحاولة غير موجودة');

  const already = db.results.find((r) => r.attemptId === attemptId);
  if (already) return already;

  const student = db.students[tg.telegramId];
  const now = new Date();
  const expiresMs = new Date(attempt.expiresAt).getTime();
  const isExpired = now.getTime() > expiresMs + 5000;
  const durationSec = Math.max(
    1,
    Math.min(
      Math.round((now.getTime() - new Date(attempt.startedAt).getTime()) / 1000),
      attempt.durationMin * 60,
    ),
  );

  const mergedAnswers: Record<string, OptionKey> = {
    ...attempt.answers,
    ...answers,
  };

  const qMap = new Map(db.questions.map((q) => [q.id, q]));
  let correctCount = 0;
  const buckets: Record<string, { total: number; correct: number }> = {};
  const review: ReviewItem[] = [];

  for (const qId of attempt.questionIds) {
    const q = qMap.get(qId);
    if (!q) continue;
    const chosen = mergedAnswers[qId] ?? null;
    const isCorrect = chosen !== null && chosen === q.correctOption;
    if (isCorrect) correctCount += 1;

    if (!buckets[q.lessonName]) buckets[q.lessonName] = { total: 0, correct: 0 };
    buckets[q.lessonName].total += 1;
    if (isCorrect) buckets[q.lessonName].correct += 1;

    review.push({
      questionId: q.id,
      code: q.code,
      lessonName: q.lessonName,
      questionType: q.questionType,
      questionText: q.questionText,
      options: { ...q.options },
      chosenOption: chosen,
      correctOption: q.correctOption,
      isCorrect,
      explanation: q.explanation,
      wrongOptionsNote: q.wrongOptionsNote,
      referenceSource: q.referenceSource,
      pageNumber: q.pageNumber,
    });
  }

  const totalQuestions = attempt.questionIds.length || 20;
  const score20 = Number(((correctCount / totalQuestions) * 20).toFixed(2));
  const percentage = Math.round((correctCount / totalQuestions) * 100);

  const weakLessons: LessonStat[] = [];
  const strongLessons: LessonStat[] = [];

  for (const [lesson, st] of Object.entries(buckets)) {
    const pct = Math.round((st.correct / st.total) * 100);
    const stat: LessonStat = { lesson, total: st.total, correct: st.correct, percent: pct };
    if (pct < 60) weakLessons.push(stat);
    else if (pct >= 75) strongLessons.push(stat);
  }

  let recommendedGroupCode: string | null = null;
  if (weakLessons.length > 0) {
    const targetLesson = weakLessons[0].lesson;
    const recGroup = db.groups.find(
      (g) => g.isPublished && g.id !== attempt.groupId && g.lessons.includes(targetLesson),
    );
    recommendedGroupCode = recGroup?.code || null;
  } else {
    const nextGroup = db.groups.find(
      (g) => g.isPublished && g.id !== attempt.groupId,
    );
    recommendedGroupCode = nextGroup?.code || null;
  }

  attempt.status = isExpired ? 'expired' : 'submitted';
  attempt.submittedAt = now.toISOString();

  const certCode = `CERT-2027-${now.toISOString().slice(5, 10).replace('-', '')}-${Math.floor(
    1000 + Math.random() * 9000,
  )}`;

  const savedIdentity = getSavedStudentIdentity(currentStudent || student);
  const resolvedName =
    savedIdentity.fullName ||
    currentStudent?.fullName ||
    student?.fullName ||
    'تلميذ المنصة';
  const resolvedClass =
    savedIdentity.classGroup ||
    currentStudent?.classGroup ||
    student?.classGroup ||
    '3 ثانوي';

  const result: ExamResult = {
    id: `res-${Date.now()}`,
    subject: 'islamic',
    attemptId,
    studentId: attempt.studentId,
    studentName: resolvedName,
    studentClass: resolvedClass,
    studentSchool: currentStudent?.school || student?.school || SCHOOL_DEFAULT,
    groupId: attempt.groupId,
    groupCode: attempt.groupCode,
    examTitle: attempt.examTitle,
    isCustom: attempt.isCustom,
    score20,
    correctCount,
    wrongCount: totalQuestions - correctCount,
    totalQuestions,
    percentage,
    durationSec,
    weakLessons,
    strongLessons,
    recommendedGroupCode,
    review,
    certCode,
    createdAt: now.toISOString(),
  };

  const cert: CertificateRecord = {
    id: `cert-${Date.now()}`,
    subject: 'islamic',
    certCode,
    resultId: result.id,
    studentId: attempt.studentId,
    studentName: result.studentName,
    studentClass: result.studentClass,
    schoolName: result.studentSchool,
    examTitle: result.examTitle,
    score20: result.score20,
    percentage: result.percentage,
    issuedAt: now.toISOString(),
  };

  db.results.unshift(result);
  db.certificates.unshift(cert);
  saveLocalDb(db);
  addMistakesFromReview('islamic', result.review);
  recordQuestionAnswered(result.totalQuestions);

  recordStudentSubmission({
    id: `sub-${result.attemptId}`,
    studentProfile: currentStudent || student,
    studentName: result.studentName,
    classGroup: result.studentClass,
    subject: 'islamic',
    lessonOrChallenge: result.examTitle,
    groupCode: result.groupCode,
    correctCount: result.correctCount,
    totalQuestions: result.totalQuestions,
    score20: result.score20,
    percentage: result.percentage,
    durationSec: result.durationSec,
    wrongAnswers: result.review
      .filter((item) => !item.isCorrect)
      .map((item) => ({
        questionCode: item.code,
        questionText: item.questionText,
        chosenText: item.chosenOption ? item.options[item.chosenOption] : 'لم يُجب',
        correctText: item.options[item.correctOption],
        lessonName: item.lessonName,
        explanation: item.explanation,
      })),
    submittedAt: result.createdAt,
  });

  return result;
}

export async function getResultWithReview(result: ExamResult): Promise<ExamResult> {
  if (result.review && result.review.length > 0) return result;
  if (result.subject === 'history_geo') return result;

  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY)) {
    const data = await callEdgeFunction<{
      attempt: any;
      answers: any[];
      questions: any[];
      options: any[];
    }>('student-api', { action: 'attempt_review', attemptId: result.attemptId });

    const ansMap = new Map(
      (data.answers || []).map((a) => [a.question_id, a.selected_option as OptionKey | null]),
    );
    const qMap = new Map((data.questions || []).map((q) => [q.id, q]));
    const optMap: Record<string, { texts: Record<OptionKey, string>; correct: OptionKey }> = {};

    for (const o of data.options || []) {
      if (!optMap[o.question_id]) {
        optMap[o.question_id] = {
          texts: { A: '', B: '', C: '', D: '' },
          correct: 'A',
        };
      }
      optMap[o.question_id].texts[o.option_key as OptionKey] = o.option_text;
      if (o.is_correct) optMap[o.question_id].correct = o.option_key as OptionKey;
    }

    const review: ReviewItem[] = (data.attempt.question_ids || [])
      .map((qId: string) => {
        const q = qMap.get(qId);
        const o = optMap[qId];
        if (!q || !o) return null;
        const chosen = ansMap.get(qId) ?? null;
        return {
          questionId: qId,
          code: q.code,
          lessonName: q.lesson_name,
          questionType: q.question_type,
          questionText: q.question_text,
          options: o.texts,
          chosenOption: chosen,
          correctOption: o.correct,
          isCorrect: chosen !== null && chosen === o.correct,
          explanation: q.explanation,
          wrongOptionsNote: q.wrong_options_note,
          referenceSource: q.reference_source,
          pageNumber: q.page_number,
        };
      })
      .filter(Boolean);

    return { ...result, review };
  }

  return result;
}

export function verifyLocalAdminCode(passcode: string): boolean {
  const expected = (import.meta.env.VITE_ADMIN_PASSCODE || 'CHAREF2027').trim();
  if (passcode.trim().toUpperCase() === expected.toUpperCase()) {
    const tg = getTelegramContext();
    const db = loadLocalDb();
    if (!db.adminTelegramIds.includes(tg.telegramId)) {
      db.adminTelegramIds.push(tg.telegramId);
      saveLocalDb(db);
    }
    return true;
  }
  return false;
}

export async function loginAdminWithPasscode(passcode: string): Promise<boolean> {
  const cleanPin = passcode.trim();
  if (!cleanPin) return false;

  const isTestMode =
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { MODE?: string } }).env?.MODE === 'test');

  if (isSupabaseConfigured && !isTestMode) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (offline) return false;

    // 1. التحقق المباشر من الرمز السري عبر دالة RPC المحمية في Supabase (admin_get_visits_stats)
    let rpcVerified = false;
    if (supabase) {
      try {
        const { error } = await supabase.rpc('admin_get_visits_stats', {
          p_pin: cleanPin,
        });
        if (!error) {
          rpcVerified = true;
        }
      } catch {
        rpcVerified = false;
      }
    }

    // 2. طلب JWT موقّع للوحة التحكم عبر auth-telegram (إن كان منشوراً ومحدّثاً)
    let edgeVerified = false;
    if (typeof fetch === 'function') {
      try {
        const authRes = await callEdgeFunction<{ token: string; role: UserRole }>(
          'auth-telegram',
          { action: 'admin_passcode_login', passcode: cleanPin },
        );
        if (authRes?.token && authRes.role === 'admin') {
          localStorage.setItem(SESSION_TOKEN_KEY, authRes.token);
          edgeVerified = true;
        }
      } catch {
        // نكتفي بنتيجة التحقق من دالة RPC إن لم تكن الوظيفة السحابية محدّثة بعد
      }
    }

    if (rpcVerified || edgeVerified) {
      // حفظ الرمز السري مؤقتاً في sessionStorage لجلسة الأستاذ فقط
      setAdminSessionPin(cleanPin);
      const tg = getTelegramContext();
      const db = loadLocalDb();
      if (!db.adminTelegramIds.includes(tg.telegramId)) {
        db.adminTelegramIds.push(tg.telegramId);
        saveLocalDb(db);
      }
      return true;
    }

    clearAdminSessionPin();
    return false;
  }

  const ok = verifyLocalAdminCode(cleanPin);
  if (ok) setAdminSessionPin(cleanPin);
  return ok;
}

export async function fetchAdminDashboardData(): Promise<{
  overview: AdminOverviewStats;
  groups: ExamGroup[];
  questions: QuestionRecord[];
  participants: AdminParticipantResult[];
  visits: PlatformVisitNotification[];
}> {
  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY)) {
    const data = await callEdgeFunction<{
      groups: any[];
      questions: any[];
      results: any[];
      students: any[];
      visits?: any[];
    }>('admin-api', { action: 'dashboard' });

    const questions: QuestionRecord[] = (data.questions || []).map((q) => {
      const texts: Record<OptionKey, string> = { A: '', B: '', C: '', D: '' };
      let correct: OptionKey = 'A';
      for (const o of q.options || []) {
        texts[o.option_key as OptionKey] = o.option_text;
        if (o.is_correct) correct = o.option_key as OptionKey;
      }
      const grp = (data.groups || []).find((g) => g.id === q.group_id);
      return {
        id: q.id,
        code: q.code,
        subject: q.subject === 'history_geo' ? 'history_geo' : 'islamic',
        groupId: q.group_id,
        groupCode: grp?.code || '',
        lessonName: q.lesson_name,
        questionType: q.question_type,
        questionText: q.question_text,
        options: texts,
        correctOption: correct,
        explanation: q.explanation,
        wrongOptionsNote: q.wrong_options_note || '',
        difficulty: q.difficulty,
        referenceSource: q.reference_source || '',
        pageNumber: q.page_number || '',
        isReviewed: q.is_reviewed,
      };
    });

    const groups: ExamGroup[] = (data.groups || []).map((g) => {
      const qs = questions.filter((q) => q.groupId === g.id);
      return {
        id: g.id,
        code: g.code,
        subject: g.subject === 'history_geo' ? 'history_geo' : 'islamic',
        title: g.title,
        subtitle: g.subtitle || '',
        description: g.description || '',
        category: g.category,
        difficulty: g.difficulty,
        durationMin: g.duration_min,
        sortOrder: g.sort_order,
        isPublished: g.is_published,
        isOpen: g.is_open,
        questionCount: qs.length,
        lessons: Array.from(new Set(qs.map((q) => q.lessonName))),
      };
    });

    const cloudGroupCodes = new Set(groups.map((g) => g.code));
    for (const bundledGrp of INITIAL_EXAM_GROUPS) {
      if (!cloudGroupCodes.has(bundledGrp.code)) {
        groups.push({ ...bundledGrp, subject: 'islamic' });
        cloudGroupCodes.add(bundledGrp.code);
      }
    }
    groups.sort((a, b) => a.sortOrder - b.sortOrder);

    const cloudQuestionCodes = new Set(questions.map((q) => q.code));
    for (const bundledQ of ALL_INITIAL_QUESTIONS) {
      if (!cloudQuestionCodes.has(bundledQ.code)) {
        questions.push({ ...bundledQ });
        cloudQuestionCodes.add(bundledQ.code);
      }
    }

    const participants: AdminParticipantResult[] = (data.results || []).map((r) => {
      const subject = r.subject === 'history_geo' ? ('history_geo' as const) : ('islamic' as const);
      return {
        resultId: r.id,
        subject,
        certCode: r.certificates?.[0]?.cert_code || r.certificates?.cert_code || '',
        studentId: r.student_id,
        studentName: r.students?.full_name || 'تلميذ',
        classGroup: r.students?.class_group || '',
        school: r.students?.school || SCHOOL_DEFAULT,
        groupCode:
          groups.find((g) => g.id === r.group_id)?.code ||
          (subject === 'history_geo' ? 'HG-COMP' : 'CUSTOM'),
        examTitle: r.exam_title,
        score20: Number(r.score_20),
        correctCount: r.correct_count,
        totalQuestions: r.total_questions,
        percentage: r.percentage,
        durationSec: r.duration_sec,
        createdAt: r.created_at,
      };
    });

    const avg =
      participants.length > 0
        ? Number(
            (
              participants.reduce((s, p) => s + p.score20, 0) / participants.length
            ).toFixed(2),
          )
        : 0;
    const passCount = participants.filter((p) => p.score20 >= 10).length;

    const visits: PlatformVisitNotification[] = (data.visits || []).map((v) => ({
      id: v.id,
      telegramId: v.telegram_id,
      accountName: v.account_name || 'زائر',
      telegramUsername: v.telegram_username || '',
      studentName: v.student_name || '',
      classGroup: v.class_group || '',
      source: v.source === 'web' ? 'web' : 'telegram',
      appEdition: v.app_edition === 'v2_islamic' ? 'v2_islamic' : 'v1_all',
      sourcePlatform: ['telegram', 'android_apk', 'pwa', 'web'].includes(v.source_platform)
        ? v.source_platform
        : v.source === 'telegram'
          ? 'telegram'
          : 'web',
      isAdminVisit: Boolean(v.is_admin_visit),
      isRead: Boolean(v.is_read),
      visitedAt: v.visited_at,
      lastSeenAt: v.last_seen_at || v.visited_at,
    }));

    const unreadVisitsCount = visits.filter((v) => !v.isRead && !v.isAdminVisit).length;

    return {
      overview: {
        totalStudents: (data.students || []).length,
        totalGroups: groups.length,
        publishedGroups: groups.filter((g) => g.isPublished).length,
        totalQuestions: questions.length,
        totalAttempts: participants.length,
        averageScore20: avg,
        passRatePercent:
          participants.length > 0
            ? Math.round((passCount / participants.length) * 100)
            : 0,
        totalVisits: visits.filter((v) => !v.isAdminVisit).length,
        unreadVisitsCount,
      },
      groups,
      questions,
      participants,
      visits,
    };
  }

  const db = loadLocalDb();
  const groups = db.groups
    .map((g) => {
      const qs = db.questions.filter((q) => q.groupId === g.id);
      return {
        ...g,
        subject: 'islamic' as const,
        questionCount: qs.length,
        lessons: Array.from(new Set(qs.map((q) => q.lessonName))),
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const combinedResults = db.results
    .map((r) => ({ ...r, subject: 'islamic' as const }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const participants: AdminParticipantResult[] = combinedResults.map((r) => ({
    resultId: r.id,
    subject: r.subject,
    certCode: r.certCode,
    studentId: r.studentId,
    studentName: r.studentName,
    classGroup: r.studentClass,
    school: r.studentSchool,
    groupCode: r.groupCode,
    examTitle: r.examTitle,
    score20: r.score20,
    correctCount: r.correctCount,
    totalQuestions: r.totalQuestions,
    percentage: r.percentage,
    durationSec: r.durationSec,
    createdAt: r.createdAt,
  }));

  const avg =
    participants.length > 0
      ? Number(
          (
            participants.reduce((s, p) => s + p.score20, 0) / participants.length
          ).toFixed(2),
        )
      : 0;
  const passCount = participants.filter((p) => p.score20 >= 10).length;

  const localVisits = (db.visits || []).slice().sort((a, b) =>
    b.visitedAt.localeCompare(a.visitedAt),
  );
  const unreadLocalCount = localVisits.filter((v) => !v.isRead && !v.isAdminVisit).length;

  return {
    overview: {
      totalStudents: Object.keys(db.students).length,
      totalGroups: groups.length,
      publishedGroups: groups.filter((g) => g.isPublished).length,
      totalQuestions: db.questions.length,
      totalAttempts: participants.length,
      averageScore20: avg,
      passRatePercent:
        participants.length > 0
          ? Math.round((passCount / participants.length) * 100)
          : 0,
      totalVisits: localVisits.filter((v) => !v.isAdminVisit).length,
      unreadVisitsCount: unreadLocalCount,
    },
    groups,
    questions: db.questions,
    participants,
    visits: localVisits,
  };
}

export async function adminMarkVisitsRead(visitId?: string): Promise<void> {
  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY)) {
    await callEdgeFunction('admin-api', {
      action: 'mark_visits_read',
      ...(visitId ? { visitId } : {}),
    });
    return;
  }

  const db = loadLocalDb();
  db.visits = (db.visits || []).map((v) =>
    !visitId || v.id === visitId ? { ...v, isRead: true } : v,
  );
  saveLocalDb(db);
}

export async function adminDeleteVisit(visitId: string): Promise<void> {
  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY)) {
    await callEdgeFunction('admin-api', { action: 'delete_visit', visitId });
    return;
  }

  const db = loadLocalDb();
  db.visits = (db.visits || []).filter((v) => v.id !== visitId);
  saveLocalDb(db);
}

export async function adminSaveGroup(group: Partial<ExamGroup>): Promise<void> {
  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY)) {
    await callEdgeFunction('admin-api', { action: 'save_group', group });
    return;
  }

  const db = loadLocalDb();
  if (group.id) {
    const idx = db.groups.findIndex((g) => g.id === group.id);
    if (idx !== -1) {
      db.groups[idx] = { ...db.groups[idx], ...group };
    }
  } else {
    const code = (group.code || `G${db.groups.length + 1}`).toUpperCase();
    db.groups.push({
      id: `group-${code}-${Date.now()}`,
      code,
      title: group.title || 'مجموعة جديدة',
      subtitle: group.subtitle || '',
      description: group.description || '',
      category: group.category || 'lesson',
      difficulty: group.difficulty || 'متوسط',
      durationMin: Number(group.durationMin || 20),
      sortOrder: Number(group.sortOrder || db.groups.length + 1),
      isPublished: false,
      isOpen: true,
      questionCount: 0,
      lessons: [],
    });
  }
  saveLocalDb(db);
}

export async function adminToggleGroup(
  groupId: string,
  field: 'is_published' | 'is_open',
  value: boolean,
): Promise<void> {
  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY)) {
    await callEdgeFunction('admin-api', {
      action: 'toggle_group',
      groupId,
      field,
      value,
    });
    return;
  }

  const db = loadLocalDb();
  const grp = db.groups.find((g) => g.id === groupId);
  if (!grp) return;

  if (field === 'is_published' && value) {
    const qCount = db.questions.filter(
      (q) => q.groupId === groupId && q.isReviewed && q.explanation.trim().length >= 5,
    ).length;
    if (qCount < 20) {
      throw new Error(
        `لا يمكن نشر المجموعة قبل توفر 20 سؤالاً مكتملاً ومراجعاً (الحالي: ${qCount})`,
      );
    }
    grp.isPublished = true;
  } else if (field === 'is_published') {
    grp.isPublished = false;
  } else {
    grp.isOpen = value;
  }
  saveLocalDb(db);
}

export async function adminSaveQuestion(question: Partial<QuestionRecord>): Promise<void> {
  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY)) {
    await callEdgeFunction('admin-api', { action: 'save_question', question });
    return;
  }

  const db = loadLocalDb();
  const grp = db.groups.find((g) => g.id === question.groupId);

  if (question.id) {
    const idx = db.questions.findIndex((q) => q.id === question.id);
    if (idx !== -1) {
      db.questions[idx] = {
        ...db.questions[idx],
        ...question,
        groupCode: grp?.code || db.questions[idx].groupCode,
      };
    }
  } else {
    db.questions.push({
      id: `q-${Date.now()}`,
      code: question.code || `${grp?.code || 'Q'}-${db.questions.length + 1}`,
      groupId: question.groupId || '',
      groupCode: grp?.code || '',
      lessonName: question.lessonName || '',
      questionType: question.questionType || 'فهم واستيعاب',
      questionText: question.questionText || '',
      options: question.options || { A: '', B: '', C: '', D: '' },
      correctOption: question.correctOption || 'A',
      explanation: question.explanation || '',
      wrongOptionsNote: question.wrongOptionsNote || '',
      difficulty: question.difficulty || 'متوسط',
      referenceSource: question.referenceSource || 'مذكرات السنة الثالثة ثانوي – المقطع الأول',
      pageNumber: question.pageNumber || '',
      isReviewed: true,
    });
  }
  saveLocalDb(db);
}

export async function adminDeleteQuestion(questionId: string): Promise<void> {
  if (isSupabaseConfigured && localStorage.getItem(SESSION_TOKEN_KEY)) {
    await callEdgeFunction('admin-api', { action: 'delete_question', questionId });
    return;
  }

  const db = loadLocalDb();
  db.questions = db.questions.filter((q) => q.id !== questionId);
  saveLocalDb(db);
}