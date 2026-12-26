import type { StudyLevel } from '../types/islamicLibrary';

export type ReaderFontScale = 'sm' | 'md' | 'lg' | 'xl';

const DONE_LESSONS_KEY = 'bac_islamic_lessons_done_v1';
const FAV_LESSONS_KEY = 'bac_islamic_lessons_fav_v1';
const RULING_CHECKS_KEY = 'bac_islamic_rulings_chk_v1';
const FONT_SCALE_KEY = 'bac_reader_font_scale_v1';
const QCM_BEST_KEY = 'bac_islamic_qcm_best_v1';

function readBoolMap(storageKey: string): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeBoolMap(storageKey: string, map: Record<string, boolean>): void {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(map));
  } catch {
    // تجاهل في حال تقييد التخزين
  }
}

export function lessonKey(level: StudyLevel, lessonId: number): string {
  return `${level}:${lessonId}`;
}

export function getCompletedLessonsMap(): Record<string, boolean> {
  return readBoolMap(DONE_LESSONS_KEY);
}

export function isLessonCompleted(level: StudyLevel, lessonId: number): boolean {
  return Boolean(getCompletedLessonsMap()[lessonKey(level, lessonId)]);
}

export function toggleLessonCompleted(level: StudyLevel, lessonId: number): boolean {
  const map = getCompletedLessonsMap();
  const key = lessonKey(level, lessonId);
  const next = !map[key];
  if (next) {
    map[key] = true;
  } else {
    delete map[key];
  }
  writeBoolMap(DONE_LESSONS_KEY, map);
  return next;
}

export function countCompletedInLevel(level: StudyLevel, totalLessons: number): number {
  const map = getCompletedLessonsMap();
  const prefix = `${level}:`;
  const count = Object.keys(map).filter((k) => k.startsWith(prefix) && map[k]).length;
  return Math.min(totalLessons, count);
}

export function getFavoriteLessonsMap(): Record<string, boolean> {
  return readBoolMap(FAV_LESSONS_KEY);
}

export function isLessonFavorite(level: StudyLevel, lessonId: number): boolean {
  return Boolean(getFavoriteLessonsMap()[lessonKey(level, lessonId)]);
}

export function toggleLessonFavorite(level: StudyLevel, lessonId: number): boolean {
  const map = getFavoriteLessonsMap();
  const key = lessonKey(level, lessonId);
  const next = !map[key];
  if (next) {
    map[key] = true;
  } else {
    delete map[key];
  }
  writeBoolMap(FAV_LESSONS_KEY, map);
  return next;
}

export function hashTextKey(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) {
    h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

export function getRulingChecksMap(): Record<string, boolean> {
  return readBoolMap(RULING_CHECKS_KEY);
}

export function toggleRulingCheck(pointText: string): boolean {
  const map = getRulingChecksMap();
  const key = hashTextKey(pointText);
  const next = !map[key];
  if (next) {
    map[key] = true;
  } else {
    delete map[key];
  }
  writeBoolMap(RULING_CHECKS_KEY, map);
  return next;
}

export function getReaderFontScale(): ReaderFontScale {
  try {
    const val = window.localStorage.getItem(FONT_SCALE_KEY);
    if (val === 'sm' || val === 'md' || val === 'lg' || val === 'xl') return val;
  } catch {
    // تجاهل
  }
  return 'md';
}

export function saveReaderFontScale(scale: ReaderFontScale): void {
  try {
    window.localStorage.setItem(FONT_SCALE_KEY, scale);
  } catch {
    // تجاهل
  }
}

export interface QcmBestScore {
  score: number;
  total: number;
}

export function getQcmBestScoresMap(): Record<string, QcmBestScore> {
  try {
    const raw = window.localStorage.getItem(QCM_BEST_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveQcmBestScore(key: string, score: number, total: number): void {
  try {
    const map = getQcmBestScoresMap();
    const prev = map[key];
    if (!prev || score / Math.max(1, total) > prev.score / Math.max(1, prev.total)) {
      map[key] = { score, total };
      window.localStorage.setItem(QCM_BEST_KEY, JSON.stringify(map));
    }
  } catch {
    // تجاهل
  }
}
