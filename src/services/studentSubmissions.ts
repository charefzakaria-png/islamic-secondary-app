import type {
  AppEdition,
  SourcePlatform,
  StudentProfile,
  StudentSubmissionRecord,
  SubjectId,
  SubmissionWrongAnswer,
} from '../types';
import {
  APP_EDITION,
  detectSourcePlatform,
  formatEditionLabel,
  formatSourcePlatformLabel,
} from './appPlatform';
import {
  formatAdminRpcError,
  getAdminSessionPin,
} from './appConfigAndEncouragement';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { getTelegramContext } from './telegram';

const STUDENT_IDENTITY_KEY = 'bac_student_identity_v1';
const LOCAL_SUBMISSIONS_KEY = 'bac_student_submissions_v1';
export const PENDING_SUBMISSIONS_KEY = 'pending_submissions';
const SESSION_TOKEN_KEY = 'bac_islamiya_jwt';
const OFFLINE_SYNC_EVENT = 'bac-offline-sync-event';
const MAX_LOCAL_SUBMISSIONS = 300;

export interface OfflineSyncEventDetail {
  type: 'queued' | 'synced' | 'updated';
  pendingCount: number;
  syncedCount: number;
}

export interface SavedStudentIdentity {
  fullName: string;
  classGroup: string;
  telegramId: string;
  telegramUsername: string;
  source: 'telegram' | 'web';
  hasExplicitName: boolean;
}

function safeStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // تجاهل امتلاء التخزين المحلي
  }
}

function emitOfflineSyncEvent(detail: OfflineSyncEventDetail): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(OFFLINE_SYNC_EVENT, { detail }));
    } catch {
      // تجاهل
    }
  }
}

export function subscribeOfflineSyncEvents(
  listener: (detail: OfflineSyncEventDetail) => void,
): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<OfflineSyncEventDetail>;
    if (custom?.detail) listener(custom.detail);
  };
  window.addEventListener(OFFLINE_SYNC_EVENT, handler);
  return () => window.removeEventListener(OFFLINE_SYNC_EVENT, handler);
}

export function getSavedStudentIdentity(
  profile?: StudentProfile | null,
): SavedStudentIdentity {
  const tg = getTelegramContext();
  let storedName = '';
  let storedClass = '';

  const raw = safeStorageGet(STUDENT_IDENTITY_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { fullName?: string; classGroup?: string };
      storedName = String(parsed.fullName || '').trim();
      storedClass = String(parsed.classGroup || '').trim();
    } catch {
      // تجاهل
    }
  }

  const fullName =
    storedName ||
    (profile?.fullName || '').trim() ||
    (tg.suggestedName || '').trim() ||
    (tg.username ? `@${tg.username}` : '');

  const classGroup = storedClass || (profile?.classGroup || '').trim();

  return {
    fullName,
    classGroup,
    telegramId: tg.telegramId,
    telegramUsername: (tg.username || '').replace(/^@/, ''),
    source: tg.isTelegram ? 'telegram' : 'web',
    hasExplicitName: Boolean(storedName || profile?.fullName || tg.suggestedName),
  };
}

export function saveStudentIdentity(input: {
  fullName: string;
  classGroup?: string;
}): SavedStudentIdentity {
  const cleanName = input.fullName.trim().slice(0, 120);
  const cleanClass = (input.classGroup || '').trim().slice(0, 80);
  safeStorageSet(
    STUDENT_IDENTITY_KEY,
    JSON.stringify({
      fullName: cleanName,
      classGroup: cleanClass,
      updatedAt: new Date().toISOString(),
    }),
  );
  return getSavedStudentIdentity();
}

export function loadLocalSubmissions(): StudentSubmissionRecord[] {
  const raw = safeStorageGet(LOCAL_SUBMISSIONS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as StudentSubmissionRecord[];
  } catch {
    // تجاهل
  }
  return [];
}

function saveLocalSubmissions(items: StudentSubmissionRecord[]): void {
  safeStorageSet(LOCAL_SUBMISSIONS_KEY, JSON.stringify(items.slice(0, MAX_LOCAL_SUBMISSIONS)));
}

export function getPendingSubmissions(): StudentSubmissionRecord[] {
  const raw = safeStorageGet(PENDING_SUBMISSIONS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as StudentSubmissionRecord[];
  } catch {
    // تجاهل
  }
  return [];
}

export function getPendingSubmissionsCount(): number {
  return getPendingSubmissions().length;
}

function savePendingSubmissions(items: StudentSubmissionRecord[]): void {
  safeStorageSet(PENDING_SUBMISSIONS_KEY, JSON.stringify(items.slice(0, MAX_LOCAL_SUBMISSIONS)));
}

function enqueuePendingSubmission(record: StudentSubmissionRecord): void {
  const queue = getPendingSubmissions().filter((item) => item.id !== record.id);
  queue.push(record);
  savePendingSubmissions(queue);
  emitOfflineSyncEvent({
    type: 'queued',
    pendingCount: queue.length,
    syncedCount: 0,
  });
}

async function postSubmissionToSupabase(
  record: StudentSubmissionRecord,
): Promise<boolean> {
  if (!isSupabaseConfigured || typeof fetch !== 'function') return false;
  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  if (!baseUrl || !anonKey) return false;
  const token = safeStorageGet(SESSION_TOKEN_KEY) || '';

  const res = await fetch(`${baseUrl}/functions/v1/submit-student-result`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      studentName: record.studentName,
      telegramId: record.telegramId,
      telegramUsername: record.telegramUsername,
      classGroup: record.classGroup,
      subject: 'islamic',
      lessonOrChallenge: record.lessonOrChallenge,
      groupCode: record.groupCode,
      correctCount: record.correctCount,
      totalQuestions: record.totalQuestions,
      score20: record.score20,
      percentage: record.percentage,
      durationSec: record.durationSec,
      wrongAnswers: record.wrongAnswers,
      isPerfectScore: record.isPerfectScore,
      source: record.source,
      appEdition: record.appEdition || APP_EDITION,
      sourcePlatform: record.sourcePlatform || detectSourcePlatform(),
      submittedAt: record.submittedAt,
    }),
  });

  if (!res.ok) return false;
  const data = await res.json().catch(() => ({ status: 'ok' }));
  return data?.status !== 'error';
}

export async function flushPendingSubmissions(): Promise<{
  syncedCount: number;
  remainingCount: number;
}> {
  const queue = getPendingSubmissions();
  if (queue.length === 0) return { syncedCount: 0, remainingCount: 0 };

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) return { syncedCount: 0, remainingCount: queue.length };

  const remaining: StudentSubmissionRecord[] = [];
  let syncedCount = 0;

  for (const record of queue) {
    try {
      const ok = await postSubmissionToSupabase(record);
      if (ok) syncedCount += 1;
      else remaining.push(record);
    } catch {
      remaining.push(record);
    }
  }

  savePendingSubmissions(remaining);
  if (syncedCount > 0) {
    emitOfflineSyncEvent({
      type: 'synced',
      pendingCount: remaining.length,
      syncedCount,
    });
  } else {
    emitOfflineSyncEvent({
      type: 'updated',
      pendingCount: remaining.length,
      syncedCount: 0,
    });
  }

  return { syncedCount, remainingCount: remaining.length };
}

export interface RecordSubmissionInput {
  id?: string;
  studentProfile?: StudentProfile | null;
  studentName?: string;
  classGroup?: string;
  subject?: SubjectId;
  lessonOrChallenge: string;
  groupCode: string;
  correctCount: number;
  totalQuestions: number;
  score20?: number;
  percentage?: number;
  durationSec?: number;
  wrongAnswers: SubmissionWrongAnswer[];
  submittedAt?: string;
}

export function recordStudentSubmission(
  input: RecordSubmissionInput,
): StudentSubmissionRecord {
  const identity = getSavedStudentIdentity(input.studentProfile);
  const totalQuestions = Math.max(1, Number(input.totalQuestions) || 1);
  const correctCount = Math.max(0, Math.min(totalQuestions, Number(input.correctCount) || 0));
  const score20 =
    typeof input.score20 === 'number' && Number.isFinite(input.score20)
      ? Number(input.score20.toFixed(2))
      : Number(((correctCount / totalQuestions) * 20).toFixed(2));
  const percentage =
    typeof input.percentage === 'number' && Number.isFinite(input.percentage)
      ? Math.round(input.percentage)
      : Math.round((correctCount / totalQuestions) * 100);
  const isPerfectScore = correctCount === totalQuestions && totalQuestions > 0;
  const submittedAt = input.submittedAt || new Date().toISOString();

  const sourcePlatform = detectSourcePlatform();
  const record: StudentSubmissionRecord = {
    id: input.id || `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    studentName:
      (input.studentName || '').trim() ||
      identity.fullName ||
      (identity.source === 'telegram' ? `تلميذ تيليغرام #${identity.telegramId}` : 'تلميذ التعليم الثانوي'),
    telegramId: identity.telegramId,
    telegramUsername: identity.telegramUsername,
    classGroup: (input.classGroup || '').trim() || identity.classGroup || 'التعليم الثانوي',
    subject: 'islamic',
    lessonOrChallenge: input.lessonOrChallenge.trim().slice(0, 180) || 'تحدي العلوم الإسلامية',
    groupCode: (input.groupCode || 'CHALLENGE').trim().slice(0, 40),
    correctCount,
    totalQuestions,
    score20,
    percentage,
    durationSec: Math.max(0, Math.round(Number(input.durationSec) || 0)),
    wrongAnswers: Array.isArray(input.wrongAnswers) ? input.wrongAnswers.slice(0, 50) : [],
    isPerfectScore,
    source: sourcePlatform === 'telegram' ? 'telegram' : 'web',
    appEdition: APP_EDITION,
    sourcePlatform,
    submittedAt,
  };

  // حفظ محلي فوري دائماً
  const current = loadLocalSubmissions().filter((item) => item.id !== record.id);
  current.unshift(record);
  saveLocalSubmissions(current);

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) {
    enqueuePendingSubmission(record);
    return record;
  }

  const isTestMode =
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { MODE?: string } }).env?.MODE === 'test');

  if (isSupabaseConfigured && !isTestMode && typeof fetch === 'function') {
    void postSubmissionToSupabase(record)
      .then((ok) => {
        if (!ok) enqueuePendingSubmission(record);
      })
      .catch(() => {
        enqueuePendingSubmission(record);
      });
  }

  return record;
}

function mapRemoteSubmission(row: any): StudentSubmissionRecord {
  const wrongRaw = Array.isArray(row.wrong_answers) ? row.wrong_answers : [];
  const validPlatforms: SourcePlatform[] = ['telegram', 'android_apk', 'pwa', 'web'];
  const sourcePlatform: SourcePlatform = validPlatforms.includes(row.source_platform)
    ? row.source_platform
    : row.source === 'telegram'
      ? 'telegram'
      : 'web';
  const appEdition: AppEdition = row.app_edition === 'v2_islamic' ? 'v2_islamic' : 'v1_all';

  return {
    id: String(row.id),
    studentName: String(row.student_name || 'تلميذ التعليم الثانوي'),
    telegramId: String(row.telegram_id || ''),
    telegramUsername: String(row.telegram_username || '').replace(/^@/, ''),
    classGroup: String(row.class_group || ''),
    subject: row.subject === 'history_geo' ? 'history_geo' : 'islamic',
    lessonOrChallenge: String(row.lesson_or_challenge || ''),
    groupCode: String(row.group_code || ''),
    correctCount: Number(row.correct_count ?? 0),
    totalQuestions: Number(row.total_questions ?? 0),
    score20: Number(row.score_20 ?? 0),
    percentage: Number(row.percentage ?? 0),
    durationSec: Number(row.duration_sec ?? 0),
    wrongAnswers: wrongRaw.map((w: any) => ({
      questionCode: w?.questionCode ? String(w.questionCode) : undefined,
      questionText: String(w?.questionText || ''),
      chosenText: String(w?.chosenText || ''),
      correctText: String(w?.correctText || ''),
      lessonName: w?.lessonName ? String(w.lessonName) : undefined,
      explanation: w?.explanation ? String(w.explanation) : undefined,
    })),
    isPerfectScore: Boolean(row.is_perfect_score),
    source: row.source === 'telegram' ? 'telegram' : 'web',
    appEdition,
    sourcePlatform,
    teacherEncouragement: row.teacher_encouragement ? String(row.teacher_encouragement) : '',
    teacherBadge: row.teacher_badge ? String(row.teacher_badge) : '',
    encouragedAt: row.encouraged_at ? String(row.encouraged_at) : null,
    submittedAt: String(row.submitted_at || row.created_at || new Date().toISOString()),
  };
}

export async function fetchAdminSubmissions(): Promise<StudentSubmissionRecord[]> {
  const localItems = loadLocalSubmissions();
  const isTestMode =
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { MODE?: string } }).env?.MODE === 'test');
  const token = safeStorageGet(SESSION_TOKEN_KEY) || '';

  if (isSupabaseConfigured && token && !isTestMode && typeof fetch === 'function') {
    const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
    if (baseUrl && anonKey) {
      try {
        const res = await fetch(`${baseUrl}/functions/v1/admin-api`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: anonKey,
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ action: 'list_submissions' }),
        });
        const data = await res.json();
        if (res.ok && data.status === 'ok' && Array.isArray(data.submissions)) {
          // لوحة تحكم موحدة تعرض مشاركات النسختين (v1_all + v2_islamic) مع أرشيف العلوم الإسلامية بالكامل
          const remoteItems = data.submissions.map(mapRemoteSubmission);
          const remoteSig = new Set(
            remoteItems.map(
              (r: StudentSubmissionRecord) =>
                `${r.studentName}|${r.groupCode}|${r.submittedAt.slice(0, 16)}`,
            ),
          );
          const merged = [
            ...remoteItems,
            ...localItems.filter(
              (l) => !remoteSig.has(`${l.studentName}|${l.groupCode}|${l.submittedAt.slice(0, 16)}`),
            ),
          ];
          return merged.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
        }
      } catch {
        // الرجوع للبيانات المحلية
      }
    }
  }

  return localItems.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

/**
 * 3. حذف مشاركة تلميذ عبر دالة RPC الآمنة admin_delete_submission مع تمرير p_pin من sessionStorage
 */
export async function deleteAdminSubmission(
  submissionId: string,
  explicitPin?: string,
): Promise<void> {
  const isTestMode =
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { MODE?: string } }).env?.MODE === 'test');

  if (
    isSupabaseConfigured &&
    !isTestMode &&
    !submissionId.startsWith('sub-')
  ) {
    const token = (safeStorageGet(SESSION_TOKEN_KEY) || '').trim();
    const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
    const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

    if (token && baseUrl && anonKey && typeof fetch === 'function') {
      const res = await fetch(`${baseUrl}/functions/v1/admin-api`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'delete_submission',
          submissionId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.status !== 'ok') {
        throw new Error(String(data?.message || 'تعذّر حذف المشاركة من الخادم'));
      }
    } else if (supabase) {
      const pin = (explicitPin ?? getAdminSessionPin()).trim();
      if (!pin) {
        throw new Error('يرجى تسجيل دخول الأستاذ أولاً لحذف المشاركة.');
      }

      const { error } = await supabase.rpc('admin_delete_submission', {
        p_pin: pin,
        p_submission_id: submissionId,
      });
      if (error) {
        throw new Error(formatAdminRpcError(error, 'تعذّر حذف المشاركة من الخادم'));
      }
    }
  }

  const nextLocal = loadLocalSubmissions().filter((item) => item.id !== submissionId);
  saveLocalSubmissions(nextLocal);
  const nextPending = getPendingSubmissions().filter((item) => item.id !== submissionId);
  savePendingSubmissions(nextPending);
}

function escapeCsvCell(value: string | number): string {
  const s = String(value ?? '').replace(/\r?\n/g, ' ');
  if (s.includes(',') || s.includes('"') || s.includes(';')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildSubmissionsCsv(submissions: StudentSubmissionRecord[]): string {
  const headers = [
    'التاريخ والوقت',
    'اسم التلميذ',
    'حساب تيليغرام',
    'القسم / الولاية',
    'المادة',
    'الدرس / التحدي',
    'الرمز',
    'الصحيحة',
    'الإجمالي',
    'العلامة /20',
    'النسبة %',
    'عدد الأخطاء',
    'النسخة',
    'المنصة',
    'وسام الأستاذ',
    'تشجيع الأستاذ',
    'ملخص الأخطاء',
  ];

  const rows = submissions.map((s) => {
    const wrongSummary = s.wrongAnswers
      .map((w, i) => `${i + 1}) ${w.questionText} [الصواب: ${w.correctText}]`)
      .join(' | ');

    return [
      new Date(s.submittedAt).toLocaleString('ar-DZ'),
      s.studentName,
      s.telegramUsername ? `@${s.telegramUsername}` : s.telegramId,
      s.classGroup || '-',
      s.subject === 'history_geo' ? 'التاريخ والجغرافيا' : 'العلوم الإسلامية',
      s.lessonOrChallenge,
      s.groupCode,
      s.correctCount,
      s.totalQuestions,
      s.score20,
      `${s.percentage}%`,
      s.wrongAnswers.length,
      formatEditionLabel(s.appEdition),
      formatSourcePlatformLabel(s.sourcePlatform || s.source),
      s.teacherBadge || '-',
      s.teacherEncouragement || '-',
      wrongSummary || 'لا توجد أخطاء',
    ].map(escapeCsvCell);
  });

  return '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function exportSubmissionsToCsv(submissions: StudentSubmissionRecord[]): void {
  const csv = buildSubmissionsCsv(submissions);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `مشاركات_العلوم_الإسلامية_الأستاذ_شارف_زكرياء_${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
