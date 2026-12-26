import {
  EDUCATIONAL_REELS,
  type EducationalReelCard,
  type IslamicReelTag,
} from '../data/reels';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const LOCAL_REELS_OVERRIDES_KEY = 'bac_reels_overrides_v1';
const SESSION_TOKEN_KEY = 'bac_islamiya_jwt';
const REELS_UPDATED_EVENT = 'bac-reels-updated';

export interface ReelCardOverrideRecord {
  id: string;
  subject: 'islamic' | 'history_geo';
  unit: string;
  tag: IslamicReelTag | string;
  title: string;
  content: string;
  evidence: string;
  tip: string;
  isActive: boolean;
  isDeleted: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface ManagedEducationalReelCard extends EducationalReelCard {
  isActive: boolean;
  isCustom?: boolean;
  sortOrder: number;
}

let remoteCache: { fetchedAt: number; rows: ReelCardOverrideRecord[] } | null = null;
const CACHE_TTL_MS = 20_000;

function isTestMode(): boolean {
  return (
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { MODE?: string } }).env?.MODE === 'test')
  );
}

function emitReelsUpdated(): void {
  remoteCache = null;
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(REELS_UPDATED_EVENT));
    } catch {
      // تجاهل
    }
  }
}

export function subscribeReelsUpdates(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  window.addEventListener(REELS_UPDATED_EVENT, listener);
  return () => window.removeEventListener(REELS_UPDATED_EVENT, listener);
}

function loadLocalOverrides(): ReelCardOverrideRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_REELS_OVERRIDES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as ReelCardOverrideRecord[];
    }
  } catch {
    // تجاهل
  }
  return [];
}

function saveLocalOverrides(rows: ReelCardOverrideRecord[]): void {
  try {
    localStorage.setItem(LOCAL_REELS_OVERRIDES_KEY, JSON.stringify(rows));
  } catch {
    // تجاهل
  }
}

function upsertLocalOverride(record: ReelCardOverrideRecord): void {
  const list = loadLocalOverrides();
  const idx = list.findIndex((r) => r.id === record.id);
  if (idx >= 0) list[idx] = record;
  else list.unshift(record);
  saveLocalOverrides(list);
}

function mapRemoteRow(row: any): ReelCardOverrideRecord {
  return {
    id: String(row.id),
    subject: row.subject === 'history_geo' ? 'history_geo' : 'islamic',
    unit: String(row.unit || ''),
    tag: String(row.tag || 'مفتاح حفظ'),
    title: String(row.title || ''),
    content: String(row.content || ''),
    evidence: String(row.evidence || ''),
    tip: String(row.tip || ''),
    isActive: row.is_active !== false,
    isDeleted: Boolean(row.is_deleted),
    sortOrder: Number(row.sort_order ?? 500),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

async function fetchRemoteOverrides(forceRefresh = false): Promise<ReelCardOverrideRecord[]> {
  if (!isSupabaseConfigured || !supabase || isTestMode()) {
    return [];
  }

  if (!forceRefresh && remoteCache && Date.now() - remoteCache.fetchedAt < CACHE_TTL_MS) {
    return remoteCache.rows;
  }

  try {
    const fetchPromise = supabase
      .from('reels_cards')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('updated_at', { ascending: false });

    const timeoutPromise = new Promise<null>((resolve) => {
      globalThis.setTimeout(() => resolve(null), 3500);
    });

    const result = await Promise.race([fetchPromise, timeoutPromise]);
    if (!result || result.error || !Array.isArray(result.data)) {
      remoteCache = { fetchedAt: Date.now(), rows: [] };
      return [];
    }

    const mapped = result.data.map(mapRemoteRow);
    remoteCache = { fetchedAt: Date.now(), rows: mapped };
    return mapped;
  } catch {
    remoteCache = { fetchedAt: Date.now(), rows: [] };
    return [];
  }
}

function detectHighlightKind(evidence: string): EducationalReelCard['highlightKind'] {
  if (evidence.includes('﴿')) return 'quran';
  if (evidence.includes('«')) return 'hadith';
  return 'rule';
}

function detectAccent(tag: string): EducationalReelCard['accent'] {
  if (tag === 'فخ بكالوريا') return 'amber';
  if (tag === 'قاعدة ذهبية' || tag === 'أركان وشروط') return 'gold';
  if (tag === 'مقارنة سريعة') return 'teal';
  return 'emerald';
}

function overrideToManagedCard(
  row: ReelCardOverrideRecord,
  isCustom: boolean,
): ManagedEducationalReelCard {
  return {
    id: row.id,
    subject: row.subject,
    category: row.tag,
    unitLabel: row.unit,
    title: row.title,
    highlight: row.evidence || undefined,
    highlightKind: detectHighlightKind(row.evidence || ''),
    body: row.content,
    bacTip: row.tip,
    accent: detectAccent(row.tag),
    isActive: row.isActive,
    isCustom,
    sortOrder: row.sortOrder,
  };
}

export function mergeReelsWithOverrides(
  overrides: ReelCardOverrideRecord[],
  includeInactive = false,
): ManagedEducationalReelCard[] {
  const overrideMap = new Map<string, ReelCardOverrideRecord>();
  for (const row of overrides) {
    overrideMap.set(row.id, row);
  }

  const bundledIds = new Set<string>();
  const result: ManagedEducationalReelCard[] = [];

  EDUCATIONAL_REELS.forEach((base, idx) => {
    bundledIds.add(base.id);
    const ov = overrideMap.get(base.id);

    // لا نعدّل بطاقات التاريخ والجغرافيا إطلاقاً
    if (base.subject === 'history_geo') {
      result.push({
        ...base,
        isActive: true,
        isCustom: false,
        sortOrder: 1000 + idx,
      });
      return;
    }

    if (ov) {
      if (ov.isDeleted) return;
      if (!includeInactive && !ov.isActive) return;
      result.push(
        overrideToManagedCard(
          {
            ...ov,
            sortOrder: Number.isFinite(ov.sortOrder) ? ov.sortOrder : idx + 1,
          },
          false,
        ),
      );
      return;
    }

    result.push({
      ...base,
      isActive: true,
      isCustom: false,
      sortOrder: idx + 1,
    });
  });

  // إضافة البطاقات الجديدة التي أنشأها الأستاذ من لوحة التحكم (في مقدمة الريلز)
  const customRows = overrides
    .filter((row) => !bundledIds.has(row.id) && row.subject === 'islamic' && !row.isDeleted)
    .filter((row) => includeInactive || row.isActive)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  for (const custom of customRows) {
    result.unshift(overrideToManagedCard(custom, true));
  }

  return result;
}

export async function loadLiveEducationalReels(options?: {
  includeInactive?: boolean;
  forceRefresh?: boolean;
}): Promise<ManagedEducationalReelCard[]> {
  const local = loadLocalOverrides();
  const remote = await fetchRemoteOverrides(Boolean(options?.forceRefresh));

  // دمج التعديلات البعيدة والمحلية (الأحدث يفوز لنفس المعرّف)
  const byId = new Map<string, ReelCardOverrideRecord>();
  for (const r of remote) byId.set(r.id, r);
  for (const l of local) {
    const prev = byId.get(l.id);
    if (!prev || l.updatedAt >= prev.updatedAt) {
      byId.set(l.id, l);
    }
  }

  return mergeReelsWithOverrides(
    Array.from(byId.values()),
    Boolean(options?.includeInactive),
  );
}

async function callAdminReelsApi(payload: Record<string, unknown>): Promise<void> {
  if (!isSupabaseConfigured || isTestMode() || typeof fetch !== 'function') return;
  let token = '';
  try {
    token = localStorage.getItem(SESSION_TOKEN_KEY) || '';
  } catch {
    token = '';
  }
  if (!token) return;

  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
  if (!baseUrl || !anonKey) return;

  const res = await fetch(`${baseUrl}/functions/v1/admin-api`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok || data.status === 'error') {
    throw new Error(data.message || 'تعذّر مزامنة بطاقة الريلز مع الخادم');
  }
}

export interface UpsertReelCardInput {
  id?: string;
  unit: string;
  tag: IslamicReelTag | string;
  title: string;
  content: string;
  evidence: string;
  tip: string;
  isActive?: boolean;
  sortOrder?: number;
}

export async function adminUpsertReelCard(
  input: UpsertReelCardInput,
): Promise<ReelCardOverrideRecord> {
  const cleanTitle = input.title.trim();
  const cleanContent = input.content.trim();
  const cleanUnit = input.unit.trim();
  if (!cleanTitle || !cleanContent || !cleanUnit) {
    throw new Error('يرجى ملء الوحدة والعنوان والمحتوى قبل الحفظ');
  }

  const record: ReelCardOverrideRecord = {
    id: input.id?.trim() || `reel-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    subject: 'islamic',
    unit: cleanUnit,
    tag: (input.tag || 'مفتاح حفظ').trim(),
    title: cleanTitle,
    content: cleanContent,
    evidence: input.evidence.trim(),
    tip: input.tip.trim(),
    isActive: input.isActive !== false,
    isDeleted: false,
    sortOrder: Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : 0,
    updatedAt: new Date().toISOString(),
  };

  upsertLocalOverride(record);
  await callAdminReelsApi({
    action: 'upsert_reel_card',
    reel: record,
  }).catch(() => {
    // في الوضع المحلي بدون جلسة سحابية نكتفي بالحفظ المحلي الفوري
  });
  emitReelsUpdated();
  return record;
}

export async function adminToggleReelActive(
  card: ManagedEducationalReelCard,
  nextActive: boolean,
): Promise<void> {
  const record: ReelCardOverrideRecord = {
    id: card.id,
    subject: 'islamic',
    unit: card.unitLabel,
    tag: card.category,
    title: card.title,
    content: card.body,
    evidence: card.highlight || '',
    tip: card.bacTip || '',
    isActive: nextActive,
    isDeleted: false,
    sortOrder: card.sortOrder,
    updatedAt: new Date().toISOString(),
  };

  upsertLocalOverride(record);
  await callAdminReelsApi({
    action: 'upsert_reel_card',
    reel: record,
  }).catch(() => {});
  emitReelsUpdated();
}

export async function adminDeleteReelCard(
  card: ManagedEducationalReelCard,
): Promise<void> {
  const record: ReelCardOverrideRecord = {
    id: card.id,
    subject: 'islamic',
    unit: card.unitLabel,
    tag: card.category,
    title: card.title,
    content: card.body,
    evidence: card.highlight || '',
    tip: card.bacTip || '',
    isActive: false,
    isDeleted: true,
    sortOrder: card.sortOrder,
    updatedAt: new Date().toISOString(),
  };

  upsertLocalOverride(record);
  await callAdminReelsApi({
    action: 'delete_reel_card',
    reelId: card.id,
    isCustom: Boolean(card.isCustom),
    reel: record,
  }).catch(() => {});
  emitReelsUpdated();
}
