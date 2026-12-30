import type {
  AppConfigRecord,
  AppEdition,
  SourcePlatform,
  TeacherEncouragementRecord,
} from '../types';
import { APP_EDITION } from './appPlatform';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const APP_CONFIG_CACHE_KEY = 'bac_unified_app_config_v1';
const ENCOURAGEMENTS_CACHE_KEY = 'bac_student_encouragements_v1';
const SEEN_ENCOURAGEMENTS_KEY = 'bac_seen_encouragements_v1';
const SESSION_TOKEN_KEY = 'bac_islamiya_jwt';
export const ADMIN_PIN_SESSION_KEY = 'bac_admin_pin_session';
const APP_CONFIG_EVENT = 'bac-app-config-updated';

async function callAdminApiWithJwt(payload: Record<string, unknown>): Promise<any | null> {
  if (typeof fetch !== 'function') return null;
  const token = (safeGet(SESSION_TOKEN_KEY) || '').trim();
  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!token || !baseUrl || !anonKey) return null;

  const res = await fetch(`${baseUrl}/functions/v1/admin-api`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.status !== 'ok') {
    throw new Error(String(data?.message || 'تعذّر تنفيذ العملية عبر جلسة الأستاذ'));
  }
  return data;
}

export interface VisitPlatformStatRow {
  app_edition: AppEdition;
  source_platform: SourcePlatform;
  total_visits: number;
}

export const PRESET_TEACHER_BADGES = [
  'أحسنت يا بطل 🏆',
  'ممتاز واصل 🌟',
  'عمل رائع 👏',
  'مستوى مشرّف 🎖️',
  'تقدّم ملحوظ 🚀',
] as const;

export const DEFAULT_APP_CONFIG: AppConfigRecord = {
  bacExamDate: '2027-06-15T08:00:00+01:00',
  bacExamLabel: 'امتحان شهادة البكالوريا — دورة جوان 2027',
  latestVersion: '1.5.0',
  v1LatestVersion: '3.1.0',
  updateNotes:
    'تحديث جديد متوفر لمنصة العلوم الإسلامية! أعد تحميل التطبيق الآن للاستمتاع بأغلفة الكتب الإسلامية الملونة، خلفيات المساجد الجديدة للتحديات، وسرعة التصفح الفائقة.',
  apkDownloadUrl:
    'https://github.com/charefzakaria-png/islamic-secondary-app/releases/latest/download/islamic-secondary-app-charef.apk',
};

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // تجاهل
  }
}

export function setAdminSessionPin(pin: string): void {
  try {
    const clean = pin.trim();
    if (!clean) {
      sessionStorage.removeItem(ADMIN_PIN_SESSION_KEY);
    } else {
      sessionStorage.setItem(ADMIN_PIN_SESSION_KEY, clean);
    }
  } catch {
    // تجاهل تقييد sessionStorage
  }
}

export function getAdminSessionPin(): string {
  try {
    return (sessionStorage.getItem(ADMIN_PIN_SESSION_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function clearAdminSessionPin(): void {
  try {
    sessionStorage.removeItem(ADMIN_PIN_SESSION_KEY);
  } catch {
    // تجاهل
  }
}

export function formatAdminRpcError(err: unknown, fallback: string): string {
  const msg = String((err as { message?: string })?.message || err || '').trim();
  if (/unauthorized|الرمز السري غير صحيح|invalid.*pin/i.test(msg)) {
    return 'الرمز السري (PIN) غير صحيح أو منتهي — يرجى إدخال رمز الأستاذ الصحيح.';
  }
  return msg || fallback;
}

function isVitestEnv(): boolean {
  return (
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { MODE?: string } }).env?.MODE === 'test')
  );
}

function mapRemoteConfig(row: any): AppConfigRecord {
  return {
    bacExamDate:
      typeof row?.bac_exam_date === 'string' && !Number.isNaN(Date.parse(row.bac_exam_date))
        ? row.bac_exam_date
        : DEFAULT_APP_CONFIG.bacExamDate,
    bacExamLabel:
      String(row?.bac_exam_label || '').trim() || DEFAULT_APP_CONFIG.bacExamLabel,
    latestVersion:
      String(row?.latest_version || '').trim() || DEFAULT_APP_CONFIG.latestVersion,
    v1LatestVersion:
      String(row?.v1_latest_version || '').trim() || DEFAULT_APP_CONFIG.v1LatestVersion,
    updateNotes:
      String(row?.update_notes ?? '').trim() || DEFAULT_APP_CONFIG.updateNotes,
    apkDownloadUrl:
      String(row?.apk_download_url || '').trim() || DEFAULT_APP_CONFIG.apkDownloadUrl,
    updatedAt: row?.updated_at ? String(row.updated_at) : undefined,
  };
}

export function getCachedAppConfig(): AppConfigRecord {
  const raw = safeGet(APP_CONFIG_CACHE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<AppConfigRecord>;
      return { ...DEFAULT_APP_CONFIG, ...parsed };
    } catch {
      // تجاهل
    }
  }
  return { ...DEFAULT_APP_CONFIG };
}

function saveCachedAppConfig(cfg: AppConfigRecord): void {
  safeSet(APP_CONFIG_CACHE_KEY, JSON.stringify(cfg));
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(APP_CONFIG_EVENT, { detail: cfg }));
    } catch {
      // تجاهل
    }
  }
}

export function subscribeAppConfigUpdates(
  listener: (cfg: AppConfigRecord) => void,
): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<AppConfigRecord>)?.detail;
    listener(detail || getCachedAppConfig());
  };
  window.addEventListener(APP_CONFIG_EVENT, handler);
  return () => window.removeEventListener(APP_CONFIG_EVENT, handler);
}

export async function fetchAppConfig(): Promise<AppConfigRecord> {
  const cached = getCachedAppConfig();
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (offline || !isSupabaseConfigured || isVitestEnv()) {
    return cached;
  }

  if (supabase) {
    try {
      // قراءة مرنة تدعم صفوف الجدول سواء كانت مفهرسة بـ id أو config_key ('v2_islamic' / 'v1_all' / 'global')
      const { data, error } = await supabase.from('app_config').select('*').limit(10);
      if (!error && Array.isArray(data) && data.length > 0) {
        const matchKey = (r: any, k: string) =>
          String(r?.id || '') === k || String(r?.config_key || '') === k;
        const v2Row = data.find((r: any) => matchKey(r, 'v2_islamic'));
        const v1Row = data.find((r: any) => matchKey(r, 'v1_all'));
        const globalRow = data.find((r: any) => matchKey(r, 'global')) || data[0];
        const editionRow = APP_EDITION === 'v2_islamic' ? v2Row : v1Row;
        const mergedRow = {
          ...globalRow,
          ...(editionRow || {}),
          latest_version:
            v2Row?.latest_version || globalRow?.latest_version || DEFAULT_APP_CONFIG.latestVersion,
          v1_latest_version:
            v1Row?.latest_version ||
            globalRow?.v1_latest_version ||
            DEFAULT_APP_CONFIG.v1LatestVersion,
          apk_download_url:
            v2Row?.apk_download_url ||
            editionRow?.apk_download_url ||
            globalRow?.apk_download_url ||
            DEFAULT_APP_CONFIG.apkDownloadUrl,
          update_notes:
            editionRow?.update_notes ||
            v2Row?.update_notes ||
            globalRow?.update_notes ||
            DEFAULT_APP_CONFIG.updateNotes,
        };
        const mapped = mapRemoteConfig(mergedRow);
        saveCachedAppConfig(mapped);
        return mapped;
      }
    } catch {
      // نكمل عبر Edge Function كخيار بديل
    }
  }

  if (typeof fetch !== 'function') return cached;
  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  if (!baseUrl || !anonKey) return cached;

  try {
    const res = await fetch(`${baseUrl}/functions/v1/student-sync-hub`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({ action: 'get_config' }),
    });
    const data = await res.json();
    if (res.ok && data.status === 'ok' && data.config) {
      const mapped = mapRemoteConfig(data.config);
      saveCachedAppConfig(mapped);
      return mapped;
    }
  } catch {
    // الرجوع للإعدادات المخزنة محلياً أوفلاين
  }
  return cached;
}

export async function updateAdminAppConfig(
  patch: Partial<AppConfigRecord>,
  explicitPin?: string,
): Promise<AppConfigRecord> {
  const merged: AppConfigRecord = {
    ...getCachedAppConfig(),
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  if (isSupabaseConfigured && !isVitestEnv()) {
    const hasJwt = Boolean((safeGet(SESSION_TOKEN_KEY) || '').trim());
    if (hasJwt) {
      await callAdminApiWithJwt({
        action: 'update_app_config',
        config: merged,
      });
    } else if (supabase) {
      const pin = (explicitPin ?? getAdminSessionPin()).trim();
      if (!pin) {
        throw new Error('يرجى تسجيل دخول الأستاذ أولاً لتحديث الإعدادات.');
      }

      const { error: errV2 } = await supabase.rpc('admin_update_app_config', {
        p_pin: pin,
        p_edition_id: 'v2_islamic',
        p_bac_exam_date: merged.bacExamDate,
        p_latest_version: merged.latestVersion,
        p_update_notes: merged.updateNotes || '',
        p_apk_download_url: merged.apkDownloadUrl || '',
      });
      if (errV2) {
        throw new Error(formatAdminRpcError(errV2, 'تعذّر تحديث إعدادات التطبيق'));
      }

      if (merged.v1LatestVersion) {
        const { error: errV1 } = await supabase.rpc('admin_update_app_config', {
          p_pin: pin,
          p_edition_id: 'v1_all',
          p_bac_exam_date: merged.bacExamDate,
          p_latest_version: merged.v1LatestVersion,
          p_update_notes: merged.updateNotes || '',
          p_apk_download_url: merged.apkDownloadUrl || '',
        });
        if (errV1) {
          throw new Error(formatAdminRpcError(errV1, 'تعذّر تحديث إصدار النسخة الأولى'));
        }
      }
    }
  }

  saveCachedAppConfig(merged);
  return merged;
}

export async function sendTeacherEncouragement(params: {
  submissionId: string;
  teacherBadge: string;
  teacherEncouragement: string;
  pin?: string;
}): Promise<{
  teacherBadge: string;
  teacherEncouragement: string;
  encouragedAt: string;
  message: string;
}> {
  const badge = params.teacherBadge.trim().slice(0, 80) || 'أحسنت يا بطل 🏆';
  const note = params.teacherEncouragement.trim().slice(0, 500);
  if (!badge && !note) {
    throw new Error('يرجى اختيار وسام أو كتابة تعليق تشجيعي');
  }
  const nowIso = new Date().toISOString();
  let serverMessage = 'تم إرسال التشجيع بنجاح';

  if (
    isSupabaseConfigured &&
    !isVitestEnv() &&
    !params.submissionId.startsWith('sub-')
  ) {
    const hasJwt = Boolean((safeGet(SESSION_TOKEN_KEY) || '').trim());
    if (hasJwt) {
      await callAdminApiWithJwt({
        action: 'encourage_submission',
        submissionId: params.submissionId,
        teacherBadge: badge,
        teacherEncouragement: note,
      });
    } else if (supabase) {
      const pin = (params.pin ?? getAdminSessionPin()).trim();
      if (!pin) {
        throw new Error('يرجى تسجيل دخول الأستاذ أولاً لإرسال التشجيع.');
      }

      const { data, error } = await supabase.rpc('admin_encourage_student', {
        p_pin: pin,
        p_submission_id: params.submissionId,
        p_encouragement: note,
        p_badge: badge,
      });
      if (error) {
        throw new Error(formatAdminRpcError(error, 'تعذّر إرسال رسالة التشجيع'));
      }
      if (data && typeof data === 'object' && 'message' in data) {
        serverMessage = String((data as { message?: string }).message || serverMessage);
      }
    }
  }

  try {
    const rawLocal = safeGet('bac_student_submissions_v1');
    if (rawLocal) {
      const arr = JSON.parse(rawLocal);
      if (Array.isArray(arr)) {
        const updatedArr = arr.map((item: any) =>
          item.id === params.submissionId
            ? {
                ...item,
                teacherBadge: badge,
                teacherEncouragement: note,
                encouragedAt: nowIso,
              }
            : item,
        );
        safeSet('bac_student_submissions_v1', JSON.stringify(updatedArr));
      }
    }
  } catch {
    // تجاهل
  }

  return {
    teacherBadge: badge,
    teacherEncouragement: note,
    encouragedAt: nowIso,
    message: serverMessage,
  };
}

/**
 * تشجيع جماعي لمشاركات متعددة أو جميع المشاركات دفعة واحدة عبر جلسة الأستاذ (دون PIN)
 */
export async function sendBulkTeacherEncouragement(params: {
  submissionIds: string[];
  onlyUnencouraged?: boolean;
  teacherBadge: string;
  teacherEncouragement: string;
}): Promise<{
  updatedCount: number;
  updatedIds: string[];
  teacherBadge: string;
  teacherEncouragement: string;
  encouragedAt: string;
}> {
  const badge = params.teacherBadge.trim().slice(0, 80) || 'أحسنت يا بطل 🏆';
  const note = params.teacherEncouragement.trim().slice(0, 500);
  const nowIso = new Date().toISOString();
  const remoteIds = params.submissionIds.filter((id) => !id.startsWith('sub-'));
  let updatedIds = [...params.submissionIds];
  let updatedCount = params.submissionIds.length;

  if (isSupabaseConfigured && !isVitestEnv() && remoteIds.length > 0) {
    const data = await callAdminApiWithJwt({
      action: 'encourage_all_submissions',
      submissionIds: remoteIds,
      onlyUnencouraged: Boolean(params.onlyUnencouraged),
      teacherBadge: badge,
      teacherEncouragement: note,
    });
    if (data) {
      updatedCount = Number(data.updatedCount ?? remoteIds.length);
      if (Array.isArray(data.updatedIds)) {
        updatedIds = data.updatedIds.map(String);
      }
    }
  }

  // تحديث الكاش المحلي للمشاركات ليعكس التشجيع الجماعي فوراً
  try {
    const idSet = new Set(updatedIds);
    const rawLocal = safeGet('bac_student_submissions_v1');
    if (rawLocal) {
      const arr = JSON.parse(rawLocal);
      if (Array.isArray(arr)) {
        const updatedArr = arr.map((item: any) =>
          idSet.has(item.id)
            ? {
                ...item,
                teacherBadge: badge,
                teacherEncouragement: note,
                encouragedAt: nowIso,
              }
            : item,
        );
        safeSet('bac_student_submissions_v1', JSON.stringify(updatedArr));
      }
    }
  } catch {
    // تجاهل
  }

  return {
    updatedCount,
    updatedIds,
    teacherBadge: badge,
    teacherEncouragement: note,
    encouragedAt: nowIso,
  };
}

export async function fetchAdminVisitsStatsRpc(
  explicitPin?: string,
): Promise<VisitPlatformStatRow[]> {
  if (!isSupabaseConfigured || !supabase || isVitestEnv()) {
    return [];
  }

  const pin = (explicitPin ?? getAdminSessionPin()).trim();
  if (!pin) {
    throw new Error('يرجى إدخال الرمز السري للأستاذ (PIN) لعرض إحصائيات الزوار.');
  }

  const { data, error } = await supabase.rpc('admin_get_visits_stats', {
    p_pin: pin,
  });
  if (error) {
    throw new Error(formatAdminRpcError(error, 'تعذّر جلب إحصائيات الزوار'));
  }

  const rows = Array.isArray(data) ? data : [];
  const validPlatforms: SourcePlatform[] = ['telegram', 'android_apk', 'pwa', 'web'];
  return rows.map((row: any) => ({
    app_edition: row?.app_edition === 'v2_islamic' ? 'v2_islamic' : 'v1_all',
    source_platform: validPlatforms.includes(row?.source_platform)
      ? (row.source_platform as SourcePlatform)
      : 'web',
    total_visits: Number(row?.total_visits ?? 0),
  }));
}

export function getSavedStudentEncouragements(): TeacherEncouragementRecord[] {
  const raw = safeGet(ENCOURAGEMENTS_CACHE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as TeacherEncouragementRecord[];
  } catch {
    // تجاهل
  }
  return [];
}

function saveStudentEncouragements(items: TeacherEncouragementRecord[]): void {
  safeSet(ENCOURAGEMENTS_CACHE_KEY, JSON.stringify(items.slice(0, 50)));
}

export function getSeenEncouragementIds(): string[] {
  const raw = safeGet(SEEN_ENCOURAGEMENTS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    // تجاهل
  }
  return [];
}

export function markEncouragementSeen(id: string): void {
  const set = new Set(getSeenEncouragementIds());
  set.add(id);
  safeSet(SEEN_ENCOURAGEMENTS_KEY, JSON.stringify(Array.from(set).slice(-100)));
}

function mapRemoteEncouragement(row: any): TeacherEncouragementRecord {
  const validPlatforms: SourcePlatform[] = ['telegram', 'android_apk', 'pwa', 'web'];
  const sp = validPlatforms.includes(row.source_platform)
    ? (row.source_platform as SourcePlatform)
    : 'web';
  const ed: AppEdition = row.app_edition === 'v2_islamic' ? 'v2_islamic' : 'v1_all';
  return {
    id: String(row.id),
    studentName: String(row.student_name || ''),
    lessonOrChallenge: String(row.lesson_or_challenge || ''),
    subject: row.subject === 'history_geo' ? 'history_geo' : 'islamic',
    score20: Number(row.score_20 ?? 0),
    correctCount: Number(row.correct_count ?? 0),
    totalQuestions: Number(row.total_questions ?? 1),
    appEdition: ed,
    sourcePlatform: sp,
    teacherBadge: String(row.teacher_badge || ''),
    teacherEncouragement: String(row.teacher_encouragement || ''),
    encouragedAt: String(row.encouraged_at || row.submitted_at || new Date().toISOString()),
    submittedAt: String(row.submitted_at || new Date().toISOString()),
  };
}

export async function fetchStudentEncouragements(params: {
  telegramId?: string;
  studentName?: string;
}): Promise<TeacherEncouragementRecord[]> {
  const cached = getSavedStudentEncouragements();

  const localEncouraged: TeacherEncouragementRecord[] = [];
  try {
    const rawSubs = safeGet('bac_student_submissions_v1');
    if (rawSubs) {
      const subs = JSON.parse(rawSubs);
      if (Array.isArray(subs)) {
        for (const s of subs) {
          if (s?.encouragedAt && (s.teacherBadge || s.teacherEncouragement)) {
            localEncouraged.push({
              id: String(s.id),
              studentName: String(s.studentName || ''),
              lessonOrChallenge: String(s.lessonOrChallenge || ''),
              subject: s.subject === 'history_geo' ? 'history_geo' : 'islamic',
              score20: Number(s.score20 ?? 0),
              correctCount: Number(s.correctCount ?? 0),
              totalQuestions: Number(s.totalQuestions ?? 1),
              appEdition: s.appEdition === 'v2_islamic' ? 'v2_islamic' : APP_EDITION,
              sourcePlatform: s.sourcePlatform || 'web',
              teacherBadge: String(s.teacherBadge || ''),
              teacherEncouragement: String(s.teacherEncouragement || ''),
              encouragedAt: String(s.encouragedAt),
              submittedAt: String(s.submittedAt || s.encouragedAt),
            });
          }
        }
      }
    }
  } catch {
    // تجاهل
  }

  const mergeList = (remote: TeacherEncouragementRecord[]) => {
    const map = new Map<string, TeacherEncouragementRecord>();
    for (const item of [...cached, ...localEncouraged, ...remote]) {
      map.set(item.id, item);
    }
    const merged = Array.from(map.values()).sort((a, b) =>
      b.encouragedAt.localeCompare(a.encouragedAt),
    );
    saveStudentEncouragements(merged);
    return merged;
  };

  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (offline || !isSupabaseConfigured || isVitestEnv() || typeof fetch !== 'function') {
    return mergeList([]);
  }

  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  if (!baseUrl || !anonKey) return mergeList([]);

  try {
    const res = await fetch(`${baseUrl}/functions/v1/student-sync-hub`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({
        action: 'get_encouragements',
        telegramId: params.telegramId || '',
        studentName: params.studentName || '',
      }),
    });
    const data = await res.json();
    if (res.ok && data.status === 'ok' && Array.isArray(data.encouragements)) {
      return mergeList(data.encouragements.map(mapRemoteEncouragement));
    }
  } catch {
    // الرجوع للمحفوظات المحلية
  }

  return mergeList([]);
}
