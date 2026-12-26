import { isSupabaseConfigured, supabase } from './supabaseClient';
import type {
  IslamicCurriculumLesson,
  StudyLevel,
} from '../types/islamicLibrary';

export interface CurriculumOverrideRecord {
  level: StudyLevel;
  lessonId: number;
  action: 'upsert' | 'delete';
  payload?: Partial<IslamicCurriculumLesson>;
  updatedAt: string;
}

const LOCAL_OVERRIDES_KEY = 'bac_curriculum_overrides_v1';
const SESSION_TOKEN_KEY = 'bac_islamiya_jwt';
const CURRICULUM_EVENT_NAME = 'bac:curriculum-updated';

let remoteOverridesCache: CurriculumOverrideRecord[] | null = null;
let remoteFetchedAt = 0;
const REMOTE_CACHE_TTL_MS = 15_000;

function readLocalOverrides(): CurriculumOverrideRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_OVERRIDES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CurriculumOverrideRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalOverrides(records: CurriculumOverrideRecord[]): void {
  try {
    localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors in restricted WebViews
  }
}

export function notifyCurriculumUpdated(): void {
  remoteOverridesCache = null;
  remoteFetchedAt = 0;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CURRICULUM_EVENT_NAME));
  }
}

export function subscribeCurriculumUpdates(onUpdate: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const localHandler = () => onUpdate();
  window.addEventListener(CURRICULUM_EVENT_NAME, localHandler);

  // Also subscribe to Supabase Realtime changes when configured so students
  // see admin updates live across devices without reloading!
  let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
  if (isSupabaseConfigured && supabase) {
    try {
      channel = supabase
        .channel('curriculum_overrides_live')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'curriculum_overrides' },
          () => {
            remoteOverridesCache = null;
            remoteFetchedAt = 0;
            onUpdate();
          },
        )
        .subscribe();
    } catch {
      // Realtime optional fallback
    }
  }

  return () => {
    window.removeEventListener(CURRICULUM_EVENT_NAME, localHandler);
    if (channel && supabase) {
      try {
        void supabase.removeChannel(channel);
      } catch {
        // Ignore cleanup errors
      }
    }
  };
}

export async function fetchAllCurriculumOverrides(
  forceRefresh = false,
): Promise<CurriculumOverrideRecord[]> {
  const localList = readLocalOverrides();

  if (
    !isSupabaseConfigured ||
    typeof fetch !== 'function' ||
    import.meta.env.MODE === 'test'
  ) {
    return localList;
  }

  const now = Date.now();
  if (!forceRefresh && remoteOverridesCache && now - remoteFetchedAt < REMOTE_CACHE_TTL_MS) {
    return mergeOverrideLists(remoteOverridesCache, localList);
  }

  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  if (!baseUrl || !anonKey) return localList;

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(`${baseUrl}/functions/v1/curriculum-sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({}),
      signal: controller.signal,
    });

    if (res.ok) {
      const json = (await res.json()) as {
        overrides?: Array<{
          level: number;
          lesson_id: number;
          action: 'upsert' | 'delete';
          payload?: Partial<IslamicCurriculumLesson>;
          updated_at?: string;
        }>;
      };
      remoteOverridesCache = (json.overrides || []).map((row) => ({
        level: row.level as StudyLevel,
        lessonId: Number(row.lesson_id),
        action: row.action === 'delete' ? 'delete' : 'upsert',
        payload: row.payload || {},
        updatedAt: row.updated_at || new Date().toISOString(),
      }));
      remoteFetchedAt = Date.now();
      return mergeOverrideLists(remoteOverridesCache, localList);
    }
    // Cache empty fallback briefly when function isn't deployed yet to avoid repeated stalls
    remoteOverridesCache = remoteOverridesCache || [];
    remoteFetchedAt = Date.now();
  } catch {
    // Offline/timeout fallback to cached remote + local overrides
    remoteOverridesCache = remoteOverridesCache || [];
    remoteFetchedAt = Date.now();
  } finally {
    globalThis.clearTimeout(timeoutId);
  }

  return mergeOverrideLists(remoteOverridesCache || [], localList);
}

function mergeOverrideLists(
  remote: CurriculumOverrideRecord[],
  local: CurriculumOverrideRecord[],
): CurriculumOverrideRecord[] {
  const byKey = new Map<string, CurriculumOverrideRecord>();
  for (const r of remote) {
    byKey.set(`${r.level}:${r.lessonId}`, r);
  }
  for (const l of local) {
    const k = `${l.level}:${l.lessonId}`;
    const prev = byKey.get(k);
    if (!prev || l.updatedAt >= prev.updatedAt) {
      byKey.set(k, l);
    }
  }
  return Array.from(byKey.values());
}

/**
 * Pure deterministic merge function: applies admin upserts and deletes on top of bundled lessons.
 */
export function applyCurriculumOverrides(
  baseLessons: IslamicCurriculumLesson[],
  level: StudyLevel,
  overrides: CurriculumOverrideRecord[],
): IslamicCurriculumLesson[] {
  const levelOverrides = overrides.filter((o) => o.level === level);
  if (levelOverrides.length === 0) return baseLessons;

  const byId = new Map<number, IslamicCurriculumLesson>();
  for (const l of baseLessons) {
    byId.set(l.id, l);
  }

  for (const ov of levelOverrides) {
    if (ov.action === 'delete') {
      byId.delete(ov.lessonId);
      continue;
    }

    const existing = byId.get(ov.lessonId);
    const payload = ov.payload || {};
    if (existing) {
      const merged: IslamicCurriculumLesson = {
        ...existing,
        ...payload,
        id: existing.id,
        level,
        lesson: payload.lesson ? { ...existing.lesson, ...payload.lesson } : existing.lesson,
        mindMapTree: Array.isArray(payload.mindMapTree)
          ? payload.mindMapTree
          : existing.mindMapTree,
      };
      if (payload.mindmapImage === '') {
        delete merged.mindmapImage;
      }
      byId.set(existing.id, merged);
    } else if (payload.title || payload.display) {
      const title = String(payload.title || payload.display || `درس ${ov.lessonId}`);
      const created: IslamicCurriculumLesson = {
        id: ov.lessonId,
        level,
        term: (payload.term as 1 | 2 | 3) || 1,
        title,
        display: String(payload.display || title),
        lesson: payload.lesson || {
          kind: 'sections',
          title,
          fullTitle: title,
          sections: [],
        },
        mindMapTree: Array.isArray(payload.mindMapTree) ? payload.mindMapTree : [],
        ...(payload.mindmapImage ? { mindmapImage: payload.mindmapImage } : {}),
        comparisonTables: payload.comparisonTables || [],
        rulings: payload.rulings || null,
        qcm: payload.qcm || null,
        bac: payload.bac || [],
      };
      byId.set(created.id, created);
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.id - b.id);
}

async function callAdminCms<T>(payload: Record<string, unknown>): Promise<T | null> {
  if (!isSupabaseConfigured || typeof fetch !== 'function') return null;
  const token = localStorage.getItem(SESSION_TOKEN_KEY) || '';
  if (!token) return null;

  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  if (!baseUrl || !anonKey) return null;

  const res = await fetch(`${baseUrl}/functions/v1/admin-api`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json();
  if (!res.ok || json.status === 'error') {
    throw new Error(json.message || 'تعذّر حفظ التعديل في الخادم السحابي');
  }
  return json as T;
}

export async function adminUpsertCurriculumLesson(
  lesson: IslamicCurriculumLesson,
): Promise<{ syncedToCloud: boolean }> {
  const now = new Date().toISOString();
  let syncedToCloud = false;

  const cloudRes = await callAdminCms<{ status: string }>({
    action: 'upsert_curriculum_lesson',
    level: lesson.level,
    lessonId: lesson.id,
    payload: lesson,
  });
  if (cloudRes) syncedToCloud = true;

  // Always update local overrides too so the admin sees changes instantaneously
  const list = readLocalOverrides().filter(
    (o) => !(o.level === lesson.level && o.lessonId === lesson.id),
  );
  list.push({
    level: lesson.level,
    lessonId: lesson.id,
    action: 'upsert',
    payload: lesson,
    updatedAt: now,
  });
  writeLocalOverrides(list);
  notifyCurriculumUpdated();

  return { syncedToCloud };
}

export async function adminDeleteCurriculumLesson(
  level: StudyLevel,
  lessonId: number,
): Promise<{ syncedToCloud: boolean }> {
  const now = new Date().toISOString();
  let syncedToCloud = false;

  const cloudRes = await callAdminCms<{ status: string }>({
    action: 'delete_curriculum_lesson',
    level,
    lessonId,
  });
  if (cloudRes) syncedToCloud = true;

  const list = readLocalOverrides().filter(
    (o) => !(o.level === level && o.lessonId === lessonId),
  );
  list.push({
    level,
    lessonId,
    action: 'delete',
    payload: {},
    updatedAt: now,
  });
  writeLocalOverrides(list);
  notifyCurriculumUpdated();

  return { syncedToCloud };
}

export async function adminResetCurriculumLesson(
  level: StudyLevel,
  lessonId: number,
): Promise<void> {
  await callAdminCms<{ status: string }>({
    action: 'reset_curriculum_lesson',
    level,
    lessonId,
  });

  const list = readLocalOverrides().filter(
    (o) => !(o.level === level && o.lessonId === lessonId),
  );
  writeLocalOverrides(list);
  notifyCurriculumUpdated();
}

export async function adminUploadMindmapImage(params: {
  level: StudyLevel;
  lessonId: number;
  file: File;
}): Promise<{ imageUrl: string; uploadedToStorage: boolean }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذّر قراءة ملف الصورة المختار.'));
    reader.readAsDataURL(params.file);
  });

  const cloudRes = await callAdminCms<{ publicUrl?: string }>({
    action: 'upload_mindmap_image',
    level: params.level,
    lessonId: params.lessonId,
    fileName: params.file.name,
    contentType: params.file.type || 'image/webp',
    dataUrl,
  });

  if (cloudRes?.publicUrl) {
    return { imageUrl: cloudRes.publicUrl, uploadedToStorage: true };
  }

  return { imageUrl: dataUrl, uploadedToStorage: false };
}
