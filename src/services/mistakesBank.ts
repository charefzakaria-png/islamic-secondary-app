import type { OptionKey, ReviewItem, SubjectId } from '../types';

const MISTAKES_BANK_KEY = 'bac_mistakes_bank_v1';
const MISTAKES_META_KEY = 'bac_mistakes_meta_v1';
const MISTAKES_EVENT = 'bac-mistakes-updated';
const MAX_MISTAKES = 150;
export const MASTERY_STREAK_REQUIRED = 2;

export interface MistakeBankEntry {
  id: string;
  subject: SubjectId;
  lessonName: string;
  questionCode: string;
  questionText: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  explanation: string;
  lastChosenOption?: OptionKey | null;
  wrongCount: number;
  consecutiveCorrect: number;
  addedAt: string;
  lastReviewedAt?: string;
}

interface MistakesMeta {
  masteredTotal: number;
}

function emitMistakesUpdate(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(MISTAKES_EVENT));
    } catch {
      // تجاهل
    }
  }
}

export function subscribeMistakesBank(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  window.addEventListener(MISTAKES_EVENT, listener);
  return () => window.removeEventListener(MISTAKES_EVENT, listener);
}

function hashMistakeKey(subject: SubjectId, code: string, text: string): string {
  const base = `${subject}:${(code || '').trim()}:${text.trim().slice(0, 80)}`;
  let hash = 0;
  for (let i = 0; i < base.length; i += 1) {
    hash = (hash * 31 + base.charCodeAt(i)) | 0;
  }
  return `mk-${subject}-${Math.abs(hash).toString(36)}`;
}

export function getMistakesBank(): MistakeBankEntry[] {
  try {
    const raw = localStorage.getItem(MISTAKES_BANK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as MistakeBankEntry[];
    }
  } catch {
    // تجاهل
  }
  return [];
}

function saveMistakesBank(items: MistakeBankEntry[]): void {
  try {
    localStorage.setItem(MISTAKES_BANK_KEY, JSON.stringify(items.slice(0, MAX_MISTAKES)));
  } catch {
    // تجاهل
  }
  emitMistakesUpdate();
}

export function getMasteredMistakesCount(): number {
  try {
    const raw = localStorage.getItem(MISTAKES_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MistakesMeta>;
      return Number(parsed.masteredTotal || 0);
    }
  } catch {
    // تجاهل
  }
  return 0;
}

function incrementMasteredCount(): void {
  const next = getMasteredMistakesCount() + 1;
  try {
    localStorage.setItem(MISTAKES_META_KEY, JSON.stringify({ masteredTotal: next }));
  } catch {
    // تجاهل
  }
}

export function getMistakesCount(): number {
  return getMistakesBank().length;
}

export interface AddMistakeInput {
  subject: SubjectId;
  lessonName: string;
  questionCode?: string;
  questionText: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  explanation: string;
  lastChosenOption?: OptionKey | null;
}

export function addMistakeToBank(input: AddMistakeInput): MistakeBankEntry {
  const list = getMistakesBank();
  const id = hashMistakeKey(input.subject, input.questionCode || '', input.questionText);
  const now = new Date().toISOString();
  const existingIdx = list.findIndex((item) => item.id === id);

  if (existingIdx >= 0) {
    const updated: MistakeBankEntry = {
      ...list[existingIdx],
      lastChosenOption: input.lastChosenOption ?? list[existingIdx].lastChosenOption,
      wrongCount: list[existingIdx].wrongCount + 1,
      consecutiveCorrect: 0,
      lastReviewedAt: now,
    };
    list.splice(existingIdx, 1);
    list.unshift(updated);
    saveMistakesBank(list);
    return updated;
  }

  const created: MistakeBankEntry = {
    id,
    subject: input.subject === 'history_geo' ? 'history_geo' : 'islamic',
    lessonName: input.lessonName || 'مراجعة عامة',
    questionCode: input.questionCode || '',
    questionText: input.questionText,
    options: { ...input.options },
    correctOption: input.correctOption,
    explanation: input.explanation || '',
    lastChosenOption: input.lastChosenOption ?? null,
    wrongCount: 1,
    consecutiveCorrect: 0,
    addedAt: now,
  };
  list.unshift(created);
  saveMistakesBank(list);
  return created;
}

export function addMistakesFromReview(
  subject: SubjectId,
  review: ReviewItem[],
): number {
  let added = 0;
  for (const item of review || []) {
    if (item.isCorrect) continue;
    addMistakeToBank({
      subject,
      lessonName: item.lessonName,
      questionCode: item.code,
      questionText: item.questionText,
      options: item.options,
      correctOption: item.correctOption,
      explanation: item.explanation,
      lastChosenOption: item.chosenOption,
    });
    added += 1;
  }
  return added;
}

export function recordMistakePracticeAttempt(
  mistakeId: string,
  isCorrect: boolean,
): {
  mastered: boolean;
  consecutiveCorrect: number;
  remainingNeeded: number;
} {
  const list = getMistakesBank();
  const idx = list.findIndex((m) => m.id === mistakeId);
  if (idx < 0) {
    return { mastered: false, consecutiveCorrect: 0, remainingNeeded: MASTERY_STREAK_REQUIRED };
  }

  const now = new Date().toISOString();
  if (isCorrect) {
    const nextStreak = list[idx].consecutiveCorrect + 1;
    if (nextStreak >= MASTERY_STREAK_REQUIRED) {
      // قاعدة الإتقان: إجابتان صحيحتان متتاليتان ← يُحذف السؤال تلقائياً من بنك الأخطاء!
      list.splice(idx, 1);
      incrementMasteredCount();
      saveMistakesBank(list);
      return { mastered: true, consecutiveCorrect: nextStreak, remainingNeeded: 0 };
    }
    list[idx] = {
      ...list[idx],
      consecutiveCorrect: nextStreak,
      lastReviewedAt: now,
    };
    saveMistakesBank(list);
    return {
      mastered: false,
      consecutiveCorrect: nextStreak,
      remainingNeeded: MASTERY_STREAK_REQUIRED - nextStreak,
    };
  }

  list[idx] = {
    ...list[idx],
    consecutiveCorrect: 0,
    wrongCount: list[idx].wrongCount + 1,
    lastReviewedAt: now,
  };
  saveMistakesBank(list);
  return {
    mastered: false,
    consecutiveCorrect: 0,
    remainingNeeded: MASTERY_STREAK_REQUIRED,
  };
}

export function removeMistakeEntry(mistakeId: string): void {
  const next = getMistakesBank().filter((m) => m.id !== mistakeId);
  saveMistakesBank(next);
}
