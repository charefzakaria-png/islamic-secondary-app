import {
  applyCurriculumOverrides,
  fetchAllCurriculumOverrides,
} from '../../services/curriculumCms';
import type {
  IslamicBacImageGallery,
  IslamicCurriculumLesson,
  IslamicStudyExtras,
  StudyLevel,
  StudyTerm,
} from '../../types/islamicLibrary';

export interface LevelMeta {
  level: StudyLevel;
  title: string;
  shortTitle: string;
  subtitle: string;
  badge: string;
  lessonCount: number;
}

export const ISLAMIC_LEVELS: LevelMeta[] = [
  {
    level: 3,
    title: 'السنة الثالثة ثانوي (البكالوريا)',
    shortTitle: '3 ثانوي • بكالوريا',
    subtitle: 'المستوى الافتراضي • جميع الشعب • 18 وحدة شاملة + QCM + حوليات البكالوريا',
    badge: 'أساسي للبكالوريا',
    lessonCount: 18,
  },
  {
    level: 2,
    title: 'السنة الثانية ثانوي',
    shortTitle: '2 ثانوي',
    subtitle: 'جميع الشعب • 22 وحدة مع الأحكام والمخططات وتدريبات QCM',
    badge: 'منهاج 2 ثانوي',
    lessonCount: 22,
  },
  {
    level: 1,
    title: 'السنة الأولى ثانوي',
    shortTitle: '1 ثانوي',
    subtitle: 'البرنامج الكامل • 24 وحدة مع التطبيقات ونماذج الاختبارات والمخططات',
    badge: 'منهاج 1 ثانوي',
    lessonCount: 24,
  },
];

export const TERM_LABELS: Record<StudyTerm, string> = {
  1: 'الفصل الأول',
  2: 'الفصل الثاني',
  3: 'الفصل الثالث',
};

const bundledLevelCache: Partial<Record<StudyLevel, IslamicCurriculumLesson[]>> = {};
let extrasCache: IslamicStudyExtras | null = null;
let bacGalleryCache: IslamicBacImageGallery | null = null;

export async function loadBundledIslamicLevelLessons(
  level: StudyLevel,
): Promise<IslamicCurriculumLesson[]> {
  if (bundledLevelCache[level]) {
    return bundledLevelCache[level]!;
  }

  let loaded: IslamicCurriculumLesson[];
  if (level === 3) {
    const mod = await import('./level3.json');
    loaded = mod.default as IslamicCurriculumLesson[];
  } else if (level === 2) {
    const mod = await import('./level2.json');
    loaded = mod.default as IslamicCurriculumLesson[];
  } else {
    const mod = await import('./level1.json');
    loaded = mod.default as IslamicCurriculumLesson[];
  }

  bundledLevelCache[level] = loaded;
  return loaded;
}

export async function loadIslamicLevelLessons(
  level: StudyLevel,
  options?: { forceRefresh?: boolean },
): Promise<IslamicCurriculumLesson[]> {
  const [bundled, overrides] = await Promise.all([
    loadBundledIslamicLevelLessons(level),
    fetchAllCurriculumOverrides(Boolean(options?.forceRefresh)),
  ]);
  return applyCurriculumOverrides(bundled, level, overrides);
}

export async function loadIslamicStudyExtras(): Promise<IslamicStudyExtras> {
  if (extrasCache) return extrasCache;
  const mod = await import('./studyExtras.json');
  extrasCache = mod.default as IslamicStudyExtras;
  return extrasCache;
}

export async function loadIslamicBacGallery(): Promise<IslamicBacImageGallery> {
  if (bacGalleryCache) return bacGalleryCache;
  const mod = await import('./bacGallery.json');
  bacGalleryCache = mod.default as IslamicBacImageGallery;
  return bacGalleryCache;
}

export function normalizeArabicSearch(input: string): string {
  return String(input || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();
}
