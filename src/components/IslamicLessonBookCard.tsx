import React from 'react';
import { CheckCircle2, FileText, Heart, PlayCircle, RotateCw } from 'lucide-react';
import type { IslamicCurriculumLesson } from '../types/islamicLibrary';

export type IslamicBookColorId =
  | 'emerald'
  | 'navy'
  | 'burgundy'
  | 'teal'
  | 'brown'
  | 'olive'
  | 'plum';

export interface IslamicBookCoverTheme {
  id: IslamicBookColorId;
  arabicName: string;
  src: string;
  baseHex: string;
  spineColor: string;
}

/**
 * لوحة الألوان الإسلامية الفاخرة (7 أغلفة جلدية مُذهّبة متناغمة بـ 100% نقاء للزخرفة الذهبية)
 */
export const ISLAMIC_BOOK_PALETTE: readonly IslamicBookCoverTheme[] = [
  {
    id: 'emerald',
    arabicName: 'الأخضر الزمردي العميق',
    src: '/images/books/book-cover-emerald.webp',
    baseHex: '#0E4D3A',
    spineColor: '#F59E0B',
  },
  {
    id: 'navy',
    arabicName: 'الكحلي الملكي الداكن',
    src: '/images/books/book-cover-navy.webp',
    baseHex: '#102443',
    spineColor: '#D97706',
  },
  {
    id: 'burgundy',
    arabicName: 'العنابي الياقوتي التراثي',
    src: '/images/books/book-cover-burgundy.webp',
    baseHex: '#5A1826',
    spineColor: '#FBBF24',
  },
  {
    id: 'teal',
    arabicName: 'الفيروزي الأندلسي الداكن',
    src: '/images/books/book-cover-teal.webp',
    baseHex: '#0D4A52',
    spineColor: '#F59E0B',
  },
  {
    id: 'brown',
    arabicName: 'البني الكلاسيكي المُعتّق',
    src: '/images/books/book-cover-brown.webp',
    baseHex: '#4A2C1D',
    spineColor: '#FBBF24',
  },
  {
    id: 'olive',
    arabicName: 'الزيتوني الملكي العميق',
    src: '/images/books/book-cover-olive.webp',
    baseHex: '#3A451E',
    spineColor: '#EAB308',
  },
  {
    id: 'plum',
    arabicName: 'البنفسجي الأرجواني الداكن',
    src: '/images/books/book-cover-plum.webp',
    baseHex: '#3B1E4A',
    spineColor: '#F59E0B',
  },
] as const;

export interface IslamicLessonBookCardProps {
  lesson: IslamicCurriculumLesson;
  displayIndex?: number;
  isDone: boolean;
  isFav: boolean;
  onOpen: (lessonId: number) => void;
  onToggleFav: (e: React.MouseEvent, lessonId: number) => void;
  onPrefetch?: () => void;
}

export function cleanLessonBookTitle(display: string): string {
  return String(display || '')
    .replace(/^\d+\s*[.\-–:]\s*/, '')
    .trim();
}

export function getBookTitleSizeClass(title: string): string {
  const len = title.length;
  if (len <= 22) return 'text-[13px] sm:text-[15px] leading-[1.45]';
  if (len <= 36) return 'text-[11.5px] sm:text-[13.5px] leading-[1.45]';
  if (len <= 52) return 'text-[10.5px] sm:text-[12px] leading-[1.42]';
  return 'text-[9.5px] sm:text-[11px] leading-[1.38]';
}

/**
 * توزيع ذكي يمنع تجاور أي كتابين بنفس اللون في شبكة العرض (2 عمود على الهاتف أو 3 أعمدة على الحاسوب).
 * بما أن عدد الألوان (7) أولي بالنسبة لـ 2 و3، فإن التقدم الدوري بـ displayIndex يمنع أي تكرار
 * أفقي أو عمودي أو قطري حتى بعد تطبيق البحث أو التصفية.
 */
export function getBookCoverForLesson(
  lesson: IslamicCurriculumLesson,
  displayIndex?: number,
): IslamicBookCoverTheme {
  const n = ISLAMIC_BOOK_PALETTE.length;
  const levelOffset = ((lesson.level ?? 3) - 1) * 2;
  const rawIdx =
    typeof displayIndex === 'number' && displayIndex >= 0
      ? levelOffset + displayIndex
      : levelOffset + Math.max(0, (lesson.id || 1) - 1);
  const idx = ((rawIdx % n) + n) % n;
  return ISLAMIC_BOOK_PALETTE[idx];
}

export const IslamicLessonBookCard: React.FC<IslamicLessonBookCardProps> = React.memo(
  ({ lesson, displayIndex, isDone, isFav, onOpen, onToggleFav, onPrefetch }) => {
    const cover = getBookCoverForLesson(lesson, displayIndex);
    const cleanTitle = cleanLessonBookTitle(lesson.display);
    const titleSizeClass = getBookTitleSizeClass(cleanTitle);
    const isPriority = typeof displayIndex === 'number' ? displayIndex < 6 : lesson.id <= 6;

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(lesson.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(lesson.id);
          }
        }}
        onPointerEnter={onPrefetch}
        onTouchStart={onPrefetch}
        aria-label={`فتح درس: ${cleanTitle}`}
        data-book-color={cover.id}
        className="cv-book group relative aspect-[3/4] w-full overflow-hidden rounded-l-2xl rounded-r-md cursor-pointer select-none transition-transform duration-200 ease-out hover:-translate-y-0.5 active:scale-[0.98]"
        style={{
          backgroundColor: cover.baseHex,
          borderRight: `4px solid ${cover.spineColor}`,
          boxShadow:
            '0 12px 24px -10px rgba(2, 6, 23, 0.58), inset -6px 0 12px rgba(0, 0, 0, 0.36)',
        }}
      >
        {/* صورة غلاف الكتاب الإسلامي المُذهّب (7 ألوان تراثية محلية مخزّنة في الكاش) */}
        <img
          src={cover.src}
          alt=""
          aria-hidden="true"
          width={480}
          height={640}
          loading={isPriority ? 'eager' : 'lazy'}
          decoding="async"
          {...(isPriority ? { fetchPriority: 'high' as const } : {})}
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.retried) {
              img.dataset.retried = '1';
              img.src = `${cover.src}?r=1`;
            } else {
              img.style.opacity = '0';
            }
          }}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />

        {/* ظل كعب الكتاب على اليمين لإبراز الطابع ثلاثي الأبعاد للكتاب العربي RTL */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-3.5"
          style={{
            background:
              'linear-gradient(270deg, rgba(0,0,0,0.48) 0%, rgba(255,235,160,0.14) 45%, transparent 100%)',
          }}
        />

        {/* الشريط العلوي المختصر: رقم الدرس + زر المفضلة خارج الزخرفة الوسطى */}
        <div className="relative z-10 flex items-center justify-between gap-1 px-2.5 pt-2.5">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold border shadow-sm"
            style={
              isDone
                ? {
                    backgroundColor: 'rgba(6, 78, 59, 0.92)',
                    borderColor: 'rgba(52, 211, 153, 0.7)',
                    color: '#D1FAE5',
                  }
                : {
                    backgroundColor: 'rgba(15, 23, 42, 0.84)',
                    borderColor: 'rgba(251, 191, 36, 0.55)',
                    color: '#FEF3C7',
                  }
            }
          >
            {isDone && <CheckCircle2 className="w-3 h-3 text-emerald-300 shrink-0" />}
            <span>الدرس {String(lesson.id).padStart(2, '0')}</span>
          </span>

          <button
            type="button"
            onClick={(e) => onToggleFav(e, lesson.id)}
            aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
            className="tactile-press p-1.5 rounded-full border transition"
            style={{
              backgroundColor: isFav ? 'rgba(153, 27, 27, 0.9)' : 'rgba(15, 23, 42, 0.78)',
              borderColor: isFav ? 'rgba(248, 113, 113, 0.7)' : 'rgba(251, 191, 36, 0.45)',
              color: isFav ? '#FECACA' : '#FDE68A',
            }}
          >
            <Heart className="w-3 h-3" fill={isFav ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* عنوان الدرس موسّط بدقة داخل الجامة الذهبية المركزية للغلاف */}
        <div
          className="pointer-events-none absolute inset-x-[26%] top-[32%] bottom-[32%] z-10 flex items-center justify-center text-center px-1"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(4, 14, 20, 0.72) 0%, rgba(4, 14, 20, 0.34) 68%, transparent 100%)',
            borderRadius: '46%',
          }}
        >
          <h3
            className={`font-quran font-bold line-clamp-3 ${titleSizeClass}`}
            style={{
              color: '#FFF8DC',
              textShadow: '0 2px 6px rgba(0, 0, 0, 0.92), 0 0 12px rgba(0, 0, 0, 0.65)',
            }}
          >
            {cleanTitle}
          </h3>
        </div>

        {/* الشريط السفلي الهادئ: حالة الدرس ومؤشرات الملخص والاستذكار والفيديو */}
        <div
          className="absolute bottom-2 inset-x-2 z-10 flex items-center justify-between gap-1 rounded-lg px-2 py-1 border"
          style={{
            backgroundColor: 'rgba(6, 14, 24, 0.84)',
            borderColor: 'rgba(251, 191, 36, 0.38)',
          }}
        >
          <span className="text-[9.5px] font-bold text-amber-200 truncate">
            {isDone ? '✓ مُنجز' : `فصل ${lesson.term}`}
          </span>

          <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <FileText className="w-3 h-3 text-amber-300" />
            <RotateCw className="w-3 h-3 text-emerald-300" />
            {lesson.youtubeId && <PlayCircle className="w-3 h-3 text-red-400" />}
          </div>
        </div>
      </div>
    );
  },
);

IslamicLessonBookCard.displayName = 'IslamicLessonBookCard';
