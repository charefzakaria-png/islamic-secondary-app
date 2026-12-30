import type { ExamGroup } from '../types';

export interface ChallengeMosqueVisual {
  src: string;
  alt: string;
  accent: 'emerald' | 'gold' | 'amber' | 'indigo';
}

/**
 * خريطة فريدة 1-إلى-1 (0% تكرار) تربط كل مجموعة تحدٍ (G01–G23) بصورة مسجد حقيقية مختلفة
 * في مجلد public/images/challenges/mosques/ (تبدأ بجميع صور المساجد الـ 7 المرفقة ثم 16 مسجداً تاريخياً).
 */
export const CHALLENGE_MOSQUE_CATALOG: readonly ChallengeMosqueVisual[] = [
  {
    src: '/images/challenges/mosques/mosque-01.webp',
    alt: 'جامع الجزائر الأعظم مع العلم الوطني الجزائري',
    accent: 'emerald',
  },
  {
    src: '/images/challenges/mosques/mosque-02.webp',
    alt: 'ساحة ومئذنة جامع الجزائر الأعظم تحت السحب',
    accent: 'gold',
  },
  {
    src: '/images/challenges/mosques/mosque-03.webp',
    alt: 'المسجد العتيق العريق — عين التوتة',
    accent: 'amber',
  },
  {
    src: '/images/challenges/mosques/mosque-04.webp',
    alt: 'أروقة ومآذن مسجد جزائري أصيل',
    accent: 'emerald',
  },
  {
    src: '/images/challenges/mosques/mosque-05.webp',
    alt: 'قاعة الصلاة الداخلية لجامع الجزائر الأعظم بقبابها وأعمدتها',
    accent: 'gold',
  },
  {
    src: '/images/challenges/mosques/mosque-06.webp',
    alt: 'جامع الجزائر الأعظم مضاء ليلاً — منظر شامل للقبة والصحن والمئذنة',
    accent: 'amber',
  },
  {
    src: '/images/challenges/mosques/mosque-07.webp',
    alt: 'مسجد مضاء ليلاً بنوافذ خضراء ومئذنتين',
    accent: 'emerald',
  },
  {
    src: '/images/challenges/mosques/mosque-08.webp',
    alt: 'جامع السلطان أحمد التاريخي بقبابه ومآذنه',
    accent: 'gold',
  },
  {
    src: '/images/challenges/mosques/mosque-09.webp',
    alt: 'جامع عقبة بن نافع التاريخي بالقيروان',
    accent: 'amber',
  },
  {
    src: '/images/challenges/mosques/mosque-10.webp',
    alt: 'قبة الصخرة المشرفة في رحاب المسجد الأقصى بالقدس',
    accent: 'gold',
  },
  {
    src: '/images/challenges/mosques/mosque-11.webp',
    alt: 'جامع كتشاوة التاريخي بالجزائر العاصمة',
    accent: 'emerald',
  },
  {
    src: '/images/challenges/mosques/mosque-12.webp',
    alt: 'مسجد الأمير عبد القادر بمدينة قسنطينة',
    accent: 'gold',
  },
  {
    src: '/images/challenges/mosques/mosque-13.webp',
    alt: 'الجامع الكبير العريق بمدينة تلمسان',
    accent: 'amber',
  },
  {
    src: '/images/challenges/mosques/mosque-14.webp',
    alt: 'مسجد الحسن الثاني ومئذنته الشامخة بالدار البيضاء',
    accent: 'emerald',
  },
  {
    src: '/images/challenges/mosques/mosque-15.webp',
    alt: 'مئذنة جامع الكتبية التاريخي بمراكش',
    accent: 'amber',
  },
  {
    src: '/images/challenges/mosques/mosque-16.webp',
    alt: 'صحن ومئذنة جامع الزيتونة المعمور بتونس',
    accent: 'gold',
  },
  {
    src: '/images/challenges/mosques/mosque-17.webp',
    alt: 'قباب ومآذن الجامع الأزهر الشريف بالقاهرة',
    accent: 'emerald',
  },
  {
    src: '/images/challenges/mosques/mosque-18.webp',
    alt: 'الجامع الأموي الكبير العريق بدمشق',
    accent: 'amber',
  },
  {
    src: '/images/challenges/mosques/mosque-19.webp',
    alt: 'جامع السليمانية بقبابه المتدرجة',
    accent: 'gold',
  },
  {
    src: '/images/challenges/mosques/mosque-20.webp',
    alt: 'جامع السلطان قابوس الأكبر بمسقط',
    accent: 'emerald',
  },
  {
    src: '/images/challenges/mosques/mosque-21.webp',
    alt: 'مسجد الملك فيصل بمآذنه الأربع عند الغروب',
    accent: 'amber',
  },
  {
    src: '/images/challenges/mosques/mosque-22.webp',
    alt: 'أروقة وصحن مسجد أحمد بن طولون التاريخي',
    accent: 'gold',
  },
  {
    src: '/images/challenges/mosques/mosque-23.webp',
    alt: 'مسجد بادشاهي العريق بقبابه البيضاء وساحته الفسيحة',
    accent: 'emerald',
  },
] as const;

export const CHALLENGE_MOSQUE_BY_CODE: Readonly<Record<string, ChallengeMosqueVisual>> =
  Object.fromEntries(
    CHALLENGE_MOSQUE_CATALOG.map((item, idx) => [
      `G${String(idx + 1).padStart(2, '0')}`,
      item,
    ]),
  );

export function getIslamicChallengePortalVisual(group: ExamGroup): ChallengeMosqueVisual {
  const code = (group.code || '').toUpperCase().trim();
  const exact = CHALLENGE_MOSQUE_BY_CODE[code];
  if (exact) return exact;

  // استخراج رقم المجموعة إن كان رمزاً مخصصاً أو جديداً لضمان صورة مسجد فريدة
  const numMatch = code.match(/(\d+)/);
  const idx = numMatch
    ? Math.max(0, parseInt(numMatch[1], 10) - 1) % CHALLENGE_MOSQUE_CATALOG.length
    : Math.max(0, (group.sortOrder || 1) - 1) % CHALLENGE_MOSQUE_CATALOG.length;

  return CHALLENGE_MOSQUE_CATALOG[idx];
}
