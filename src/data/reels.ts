import type { SubjectId } from '../types';
import {
  ISLAMIC_REELS_PART_1,
  type IslamicReelJsonItem,
  type IslamicReelTag,
} from './reels/islamicReelsPart1';
import { ISLAMIC_REELS_PART_2 } from './reels/islamicReelsPart2';
import { ISLAMIC_REELS_PART_3 } from './reels/islamicReelsPart3';

export type { IslamicReelJsonItem, IslamicReelTag };

export interface EducationalReelCard {
  id: string;
  numericId?: number;
  subject: SubjectId;
  category: string;
  unitLabel: string;
  title: string;
  highlight?: string;
  highlightKind?: 'quran' | 'hadith' | 'date' | 'term' | 'rule';
  body: string;
  bacTip: string;
  accent: 'emerald' | 'gold' | 'navy' | 'teal' | 'amber';
}

/**
 * جميع بطاقات ريلز العلوم الإسلامية (108 بطاقات تغطي جميع وحدات التعليم الثانوي والمنهجية)
 */
export const ISLAMIC_REELS_JSON: IslamicReelJsonItem[] = [
  ...ISLAMIC_REELS_PART_1,
  ...ISLAMIC_REELS_PART_2,
  ...ISLAMIC_REELS_PART_3,
];

export const ISLAMIC_REEL_UNITS: string[] = Array.from(
  new Set(ISLAMIC_REELS_JSON.map((item) => item.unit)),
);

function detectIslamicHighlightKind(
  evidence: string,
): EducationalReelCard['highlightKind'] {
  if (evidence.includes('﴿')) return 'quran';
  if (evidence.includes('«')) return 'hadith';
  return 'rule';
}

function detectIslamicAccent(
  tag: IslamicReelTag,
): EducationalReelCard['accent'] {
  if (tag === 'فخ بكالوريا') return 'amber';
  if (tag === 'قاعدة ذهبية' || tag === 'أركان وشروط') return 'gold';
  if (tag === 'مقارنة سريعة') return 'teal';
  return 'emerald';
}

export const EDUCATIONAL_REELS: EducationalReelCard[] = ISLAMIC_REELS_JSON.map(
  (item) => ({
    id: `reel-isl-${String(item.id).padStart(3, '0')}`,
    numericId: item.id,
    subject: 'islamic',
    category: item.tag,
    unitLabel: item.unit,
    title: item.title,
    highlight: item.evidence,
    highlightKind: detectIslamicHighlightKind(item.evidence),
    body: item.content,
    bacTip: item.tip,
    accent: detectIslamicAccent(item.tag),
  }),
);
