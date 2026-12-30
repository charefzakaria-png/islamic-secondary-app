import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  GitBranch,
  Heart,
  Layers,
  ListChecks,
  Loader2,
  PlayCircle,
  RotateCw,
  Search,
  Shuffle,
  Sparkles,
  ZoomIn,
} from 'lucide-react';
import { InteractiveMindMap } from '../components/InteractiveMindMap';
import { LessonYouTubeCard } from '../components/LessonYouTubeCard';
import { SignedImageLightbox } from '../components/SignedImageLightbox';
import { subscribeCurriculumUpdates } from '../services/curriculumCms';
import {
  exportFullLevelSummaryPdf,
  exportLessonSummaryPdf,
} from '../utils/islamicPdfExport';
import { downloadSignedImage } from '../utils/signedImageDownload';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import {
  ActionButton,
  GlassCard,
  IslamicArchBanner,
  LoadingSkeletonList,
  StatusAlert,
} from '../components/GlassUI';
import {
  IslamicComparisonTableView,
  IslamicQcmRunner,
  RichIslamicText,
  SupervisorFooter,
} from '../components/RichIslamicContent';
import {
  ISLAMIC_LEVELS,
  TERM_LABELS,
  loadIslamicLevelLessons,
  loadIslamicStudyExtras,
  normalizeArabicSearch,
} from '../data/islamic';
import {
  countCompletedInLevel,
  getCompletedLessonsMap,
  getFavoriteLessonsMap,
  getReaderFontScale,
  getRulingChecksMap,
  hashTextKey,
  isLessonCompleted,
  isLessonFavorite,
  saveReaderFontScale,
  toggleLessonCompleted,
  toggleLessonFavorite,
  toggleRulingCheck,
  type ReaderFontScale,
} from '../services/studyProgress';
import type {
  FlashcardCategory,
  IslamicCurriculumLesson,
  IslamicFlashcard,
  IslamicReviewCard,
  IslamicStudyExtras,
  StudyLevel,
  StudyTerm,
} from '../types/islamicLibrary';

const FONT_SCALES: ReaderFontScale[] = ['sm', 'md', 'lg', 'xl'];

const FLASHCARD_CATEGORIES: Array<'all' | FlashcardCategory> = [
  'all',
  'تعريفات',
  'أقسام وأنواع',
  'شروط وأركان',
  'وسائل وأسباب',
  'آثار ومقاصد',
  'أدلة وشواهد',
  'مقارنات ومنهجية',
  'أحكام وفوائد',
];

function isDetailedExplanationTitle(title?: string): boolean {
  const t = String(title || '').trim();
  if (!t) return false;
  return /الإيضاح|التحليل|الشرح التفصيلي|شرح إضافي/.test(t);
}

// =========================================================
// مكوّن عرض «الملخص السريع» المستقل لدرس واحد (6 محاور رسمية)
// =========================================================
const SingleLessonQuickSummaryCard: React.FC<{
  rev: IslamicReviewCard;
  onOpenLesson?: () => void;
}> = ({ rev, onOpenLesson }) => (
  <GlassCard goldBorder className="p-4 space-y-3">
    <div className="flex items-start justify-between gap-2">
      <div className="space-y-0.5">
        <span
          className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--border-gold)',
            color: 'var(--accent-gold-text)',
          }}
        >
          ملخص سريع مطابق للتدرّج الوزاري الرسمي • 6 محاور
        </span>
        <h4
          className="font-display text-sm sm:text-base font-extrabold pr-2.5 border-r-4 leading-snug mt-1"
          style={{
            borderRightColor: 'var(--accent-islamic)',
            color: 'var(--accent-islamic-text)',
          }}
        >
          {rev.lessonId ? `${rev.lessonId}. ` : ''}
          {rev.lessonTitle}
        </h4>
      </div>
      {onOpenLesson && (
        <button
          type="button"
          onClick={onOpenLesson}
          className="tactile-press shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-lg border"
          style={{
            backgroundColor: 'var(--accent-islamic-soft)',
            borderColor: 'var(--accent-islamic-border)',
            color: 'var(--accent-islamic-text)',
          }}
        >
          فتح الدرس
        </button>
      )}
    </div>

    {rev.taarifat && (
      <div
        className="rounded-xl p-2.5 border text-xs font-question leading-relaxed"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="font-display font-extrabold text-[11px] mb-1"
          style={{ color: 'var(--accent-gold-text)' }}
        >
          1. المفهوم والتعريف الدقيق
        </div>
        <p className="whitespace-pre-line">{rev.taarifat}</p>
      </div>
    )}

    {rev.dalil && (
      <div
        className="rounded-xl p-2.5 border text-xs font-question leading-relaxed"
        style={{
          backgroundColor: 'var(--accent-islamic-soft)',
          borderColor: 'var(--accent-islamic-border)',
        }}
      >
        <div
          className="font-display font-extrabold text-[11px] mb-1"
          style={{ color: 'var(--accent-islamic-text)' }}
        >
          2. السند الشرعي ومحل الشاهد
        </div>
        <p className="whitespace-pre-line">{rev.dalil}</p>
      </div>
    )}

    {rev.coreElements && (
      <div
        className="rounded-xl p-2.5 border text-xs font-question leading-relaxed"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="font-display font-extrabold text-[11px] mb-1"
          style={{ color: 'var(--text-primary)' }}
        >
          3. المحاور والعناصر الأساسية للدرس
        </div>
        <p className="whitespace-pre-line">{rev.coreElements}</p>
      </div>
    )}

    {rev.effectsAndMaqasid && (
      <div
        className="rounded-xl p-2.5 border text-xs font-question leading-relaxed"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="font-display font-extrabold text-[11px] mb-1"
          style={{ color: 'var(--accent-info-text)' }}
        >
          4. الآثار والحكمة والمقاصد
        </div>
        <p className="whitespace-pre-line">{rev.effectsAndMaqasid}</p>
      </div>
    )}

    {rev.distinctionsAndTips && (
      <div
        className="rounded-xl p-2.5 border text-xs font-question leading-relaxed"
        style={{
          backgroundColor: 'var(--accent-gold-soft)',
          borderColor: 'var(--border-gold)',
        }}
      >
        <div
          className="font-display font-extrabold text-[11px] mb-1"
          style={{ color: 'var(--accent-gold-text)' }}
        >
          5. نقاط التمييز والمقارنات والتنبيهات المنهجية
        </div>
        <p className="whitespace-pre-line">{rev.distinctionsAndTips}</p>
      </div>
    )}

    {(rev.ahkam || rev.fawaid) && (
      <div
        className="rounded-xl p-2.5 border text-xs font-question leading-relaxed space-y-1"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="font-display font-extrabold text-[11px]"
          style={{ color: 'var(--success-badge)' }}
        >
          6. أهم الأحكام والفوائد
        </div>
        {rev.ahkam && (
          <div>
            <strong style={{ color: 'var(--success-badge)' }}>الأحكام: </strong>
            {rev.ahkam}
          </div>
        )}
        {rev.fawaid && (
          <div>
            <strong style={{ color: 'var(--accent-info-text)' }}>الفوائد: </strong>
            {rev.fawaid}
          </div>
        )}
      </div>
    )}
  </GlassCard>
);

// =========================================================
// مكوّن «الاستذكار» التفاعلي المستقل لدرس واحد
// =========================================================
const SingleLessonFlashcardsDeck: React.FC<{
  cards: IslamicFlashcard[];
  lessonTitle?: string;
}> = ({ cards, lessonTitle }) => {
  const { playFeedback } = useTheme();
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [catFilter, setCatFilter] = useState<'all' | FlashcardCategory>('all');
  const [shuffleSeed, setShuffleSeed] = useState(0);

  useEffect(() => {
    setIdx(0);
    setFlipped(false);
    setCatFilter('all');
    setShuffleSeed(0);
  }, [lessonTitle, cards.length]);

  const deck = useMemo(() => {
    const base = catFilter === 'all' ? cards : cards.filter((c) => c.category === catFilter);
    if (shuffleSeed === 0) return base;
    const copy = [...base];
    let seed = shuffleSeed * 9301 + 49297;
    for (let i = copy.length - 1; i > 0; i -= 1) {
      seed = (seed * 9301 + 49297) % 233280;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [cards, catFilter, shuffleSeed]);

  if (cards.length === 0) {
    return (
      <GlassCard className="p-6 text-center text-xs">
        <span style={{ color: 'var(--text-secondary)' }}>
          لا توجد بطاقات استذكار مسجلة لهذا الدرس بعد.
        </span>
      </GlassCard>
    );
  }

  const safeIdx = Math.min(idx, Math.max(0, deck.length - 1));
  const currentCard = deck[safeIdx];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 flex-1">
          {FLASHCARD_CATEGORIES.map((cat) => {
            const count =
              cat === 'all'
                ? cards.length
                : cards.filter((c) => c.category === cat).length;
            if (cat !== 'all' && count === 0) return null;
            const active = catFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  setCatFilter(cat);
                  setIdx(0);
                  setFlipped(false);
                }}
                style={
                  active
                    ? {
                        background: 'var(--btn-emerald-bg)',
                        color: 'var(--btn-emerald-text)',
                        borderColor: 'var(--accent-islamic-border)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface-subtle)',
                        color: 'var(--text-secondary)',
                        borderColor: 'var(--border-subtle)',
                      }
                }
                className="tactile-press shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold border transition"
              >
                {cat === 'all' ? `الكل (${count})` : `${cat} (${count})`}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            playFeedback('tap');
            setShuffleSeed((s) => s + 1);
            setIdx(0);
            setFlipped(false);
          }}
          className="tactile-press shrink-0 inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--border-gold)',
            color: 'var(--accent-gold-text)',
          }}
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span>{shuffleSeed > 0 ? 'إعادة خلط' : 'خلط عشوائي'}</span>
        </button>
      </div>

      {currentCard && (
        <>
          <div className="flex items-center justify-between text-xs px-1">
            <span style={{ color: 'var(--accent-gold-text)' }} className="font-bold">
              بطاقة {safeIdx + 1} من {deck.length}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              انقر على البطاقة لكشف الإجابة
            </span>
          </div>

          <GlassCard
            goldBorder
            onClick={() => {
              playFeedback('tap');
              setFlipped((f) => !f);
            }}
            className="p-5 sm:p-6 min-h-[230px] flex flex-col items-center justify-center text-center space-y-3"
          >
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {currentCard.category && (
                <span
                  className="text-[10px] font-bold px-2.5 py-0.5 rounded-full border"
                  style={{
                    backgroundColor: 'var(--accent-islamic-soft)',
                    borderColor: 'var(--accent-islamic-border)',
                    color: 'var(--accent-islamic-text)',
                  }}
                >
                  محور: {currentCard.category}
                </span>
              )}
              <span
                className="text-[11px] font-extrabold px-3 py-0.5 rounded-full border"
                style={{
                  backgroundColor: flipped
                    ? 'var(--success-bg)'
                    : 'var(--accent-gold-soft)',
                  borderColor: flipped
                    ? 'var(--success-border)'
                    : 'var(--border-gold)',
                  color: flipped
                    ? 'var(--success-badge)'
                    : 'var(--accent-gold-text)',
                }}
              >
                {flipped ? 'الإجابة العلمية الدقيقة' : 'سؤال الاستذكار'}
              </span>
            </div>

            <p
              className={`font-question text-sm sm:text-base leading-relaxed whitespace-pre-line ${
                flipped ? 'text-right w-full font-medium' : 'font-bold'
              }`}
            >
              {flipped ? currentCard.answer : currentCard.question}
            </p>

            <span
              className="inline-flex items-center gap-1 text-[11px] pt-2"
              style={{ color: 'var(--text-secondary)' }}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{flipped ? 'اضغط للعودة للسؤال' : 'اضغط لكشف الإجابة'}</span>
            </span>
          </GlassCard>

          <div className="grid grid-cols-2 gap-2.5">
            <ActionButton
              variant="outline"
              disabled={safeIdx === 0}
              onClick={() => {
                playFeedback('tap');
                setFlipped(false);
                setIdx((i) => Math.max(0, i - 1));
              }}
            >
              <span>البطاقة السابقة</span>
            </ActionButton>
            <ActionButton
              variant="emerald"
              disabled={safeIdx >= deck.length - 1}
              onClick={() => {
                playFeedback('tap');
                setFlipped(false);
                setIdx((i) => Math.min(deck.length - 1, i + 1));
              }}
            >
              <span>البطاقة التالية</span>
            </ActionButton>
          </div>
        </>
      )}
    </div>
  );
};

// =========================================================
// شاشة قائمة الدروس والملخصات (مقسمة 3 ثانوي افتراضياً / 2 / 1)
// =========================================================
export const IslamicLessonsScreen: React.FC = () => {
  const {
    navigate,
    selectedStudyLevel,
    setSelectedStudyLevel,
    openLessonReader,
  } = useApp();
  const { playFeedback } = useTheme();

  const [levelLessons, setLevelLessons] = useState<IslamicCurriculumLesson[]>([]);
  const [extras, setExtras] = useState<IslamicStudyExtras | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'lessons' | 'flashcards' | 'review'>('lessons');
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'done' | 'fav'>('all');
  const [termFilter, setTermFilter] = useState<0 | 1 | 2 | 3>(0);

  const [doneMap, setDoneMap] = useState<Record<string, boolean>>(() => getCompletedLessonsMap());
  const [favMap, setFavMap] = useState<Record<string, boolean>>(() => getFavoriteLessonsMap());
  const [selectedExtraLessonId, setSelectedExtraLessonId] = useState<number>(1);
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);

  useEffect(() => {
    return subscribeCurriculumUpdates(() => {
      setSyncVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingData(true);
    setLoadErr(null);

    Promise.all([
      loadIslamicLevelLessons(selectedStudyLevel, { forceRefresh: syncVersion > 0 }),
      loadIslamicStudyExtras(),
    ])
      .then(([lessonsData, extrasData]) => {
        if (!active) return;
        setLevelLessons(lessonsData);
        setExtras(extrasData);
        setDoneMap(getCompletedLessonsMap());
        setFavMap(getFavoriteLessonsMap());
        setSelectedExtraLessonId(lessonsData[0]?.id || 1);
      })
      .catch(() => {
        if (!active) return;
        setLoadErr('تعذّر تحميل بيانات هذا المستوى.');
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [selectedStudyLevel, syncVersion]);

  const currentLevelMeta =
    ISLAMIC_LEVELS.find((l) => l.level === selectedStudyLevel) || ISLAMIC_LEVELS[0];

  const completedCount = useMemo(() => {
    return countCompletedInLevel(selectedStudyLevel, levelLessons.length || currentLevelMeta.lessonCount);
  }, [selectedStudyLevel, levelLessons.length, currentLevelMeta.lessonCount, doneMap]);

  const totalCount = levelLessons.length || currentLevelMeta.lessonCount;
  const progressPct = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;

  const filteredLessons = useMemo(() => {
    const q = normalizeArabicSearch(search);
    return levelLessons.filter((item) => {
      const k = `${selectedStudyLevel}:${item.id}`;
      const isDone = Boolean(doneMap[k]);
      const isFav = Boolean(favMap[k]);

      if (filterMode === 'done' && !isDone) return false;
      if (filterMode === 'pending' && isDone) return false;
      if (filterMode === 'fav' && !isFav) return false;
      if (termFilter !== 0 && item.term !== termFilter) return false;

      if (!q) return true;
      const inTitle = normalizeArabicSearch(item.display).includes(q);
      if (inTitle) return true;

      const bodyText =
        item?.lesson?.kind === 'blocks'
          ? (item.lesson?.blocks || [])
              .map((b) => `${b?.title || ''} ${(b?.lines || []).join(' ')}`)
              .join(' ')
          : (item?.lesson?.sections || [])
              .map((s) => `${s?.title || ''} ${s?.content || ''}`)
              .join(' ');
      return normalizeArabicSearch(bodyText).includes(q);
    });
  }, [levelLessons, selectedStudyLevel, search, filterMode, termFilter, doneMap, favMap]);

  const allFlashcards = extras?.flashcards[String(selectedStudyLevel) as '1' | '2' | '3'] || [];
  const allReviews = extras?.review[String(selectedStudyLevel) as '1' | '2' | '3'] || [];

  const selectedLessonFlashcards = useMemo(
    () => allFlashcards.filter((c) => c.lessonId === selectedExtraLessonId),
    [allFlashcards, selectedExtraLessonId],
  );
  const selectedLessonReview = useMemo(
    () => allReviews.find((r) => r.lessonId === selectedExtraLessonId) || allReviews[0] || null,
    [allReviews, selectedExtraLessonId],
  );

  const handleToggleFavInList = (e: React.MouseEvent, lessonId: number) => {
    e.stopPropagation();
    playFeedback('tap');
    toggleLessonFavorite(selectedStudyLevel, lessonId);
    setFavMap(getFavoriteLessonsMap());
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playFeedback('tap');
            navigate('islamic_home');
          }}
          style={{ color: 'var(--accent-gold-text)' }}
          className="tactile-press inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لبوابة العلوم الإسلامية</span>
        </button>

        <span
          className="text-[11px] font-bold border px-2.5 py-0.5 rounded-full"
          style={{
            backgroundColor: 'var(--accent-islamic-soft)',
            borderColor: 'var(--accent-islamic-border)',
            color: 'var(--accent-islamic-text)',
          }}
        >
          إشراف الأستاذ شارف زكرياء
        </span>
      </div>

      <IslamicArchBanner
        backgroundImage="/images/portals/lessons-hub.webp"
        badge="المنهاج الرسمي الجزائري • 3 مستويات"
        title="الدروس والملخصات المنظمة"
        subtitle="دروس مشكولة ومرتبة حسب التدرجات السنوية الرسمية مع ملخص سريع واستذكار وفيديو شرح مدمج لكل درس"
      />

      {/* اختيار المستوى: السنة الثالثة ثانوي كخيار افتراضي بارز */}
      <div className="grid grid-cols-3 gap-2">
        {ISLAMIC_LEVELS.map((lvl) => {
          const active = selectedStudyLevel === lvl.level;
          return (
            <button
              key={lvl.level}
              type="button"
              onClick={() => {
                playFeedback('tap');
                setSelectedStudyLevel(lvl.level as StudyLevel);
                setTermFilter(0);
              }}
              style={
                active
                  ? {
                      background: 'var(--btn-emerald-bg)',
                      color: 'var(--btn-emerald-text)',
                      borderColor: 'var(--accent-islamic-border)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-subtle)',
                      color: 'var(--text-secondary)',
                      borderColor: 'var(--border-subtle)',
                    }
              }
              className="tactile-press rounded-2xl border p-2.5 text-center transition shadow-sm"
            >
              <div className="font-display text-xs sm:text-sm font-extrabold">
                {lvl.shortTitle}
              </div>
              <div className="text-[10px] opacity-90 mt-0.5">{lvl.lessonCount} درساً</div>
            </button>
          );
        })}
      </div>

      {/* شريط التقدم للمستوى الحالي */}
      <GlassCard goldBorder className="p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold" style={{ color: 'var(--accent-gold-text)' }}>
            تقدم المراجعة ({currentLevelMeta.title}):
          </span>
          <span className="font-extrabold" style={{ color: 'var(--accent-islamic-text)' }}>
            أتممت {completedCount} من {totalCount} درساً ({progressPct}%)
          </span>
        </div>
        <div
          className="h-2.5 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(270deg, var(--accent-islamic), var(--accent-gold))',
            }}
          />
        </div>
      </GlassCard>

      {/* قسم ملخصات الأستاذ شارف زكرياء (PDF) الشامل لجميع السنوات والمقاطع */}
      <GlassCard goldBorder className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
            <div className="min-w-0">
              <div
                className="font-display text-xs sm:text-sm font-extrabold truncate"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                ملخصات الأستاذ شارف زكرياء (PDF) — {currentLevelMeta.shortTitle}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                ملخصات قابلة للطباعة بتنسيق عربي RTL شامل لجميع الوحدات والمقاطع ({levelLessons.length} وحدة)
              </div>
            </div>
          </div>

          {selectedStudyLevel === 3 && (
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                navigate('islamic_bac_annals');
              }}
              className="tactile-press inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--accent-islamic-soft)',
                borderColor: 'var(--accent-islamic-border)',
                color: 'var(--accent-islamic-text)',
              }}
            >
              <Award className="w-3.5 h-3.5" />
              <span>حوليات البكالوريا</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            disabled={pdfProgress !== null || levelLessons.length === 0}
            onClick={async () => {
              if (pdfProgress !== null || levelLessons.length === 0) return;
              playFeedback('tap');
              setPdfProgress('جاري تجهيز الملخص الشامل...');
              try {
                await exportFullLevelSummaryPdf(selectedStudyLevel, levelLessons, {
                  term: 0,
                  onProgress: (cur, tot) => setPdfProgress(`جاري إنشاء صفحة ${cur} من ${tot}...`),
                });
              } finally {
                setPdfProgress(null);
              }
            }}
            className="tactile-press py-2.5 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 disabled:opacity-60"
            style={{
              background: 'var(--btn-emerald-bg)',
              color: 'var(--btn-emerald-text)',
            }}
          >
            {pdfProgress ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Download className="w-4 h-4 shrink-0" />
            )}
            <span>
              {pdfProgress || `تحميل الملخص الشامل لكل الدروس (${levelLessons.length} وحدة)`}
            </span>
          </button>

          <div className="grid grid-cols-3 gap-1.5">
            {([1, 2, 3] as StudyTerm[]).map((t) => (
              <button
                key={t}
                type="button"
                disabled={pdfProgress !== null || levelLessons.length === 0}
                onClick={async () => {
                  if (pdfProgress !== null || levelLessons.length === 0) return;
                  playFeedback('tap');
                  setPdfProgress(`تجهيز ${TERM_LABELS[t]}...`);
                  try {
                    await exportFullLevelSummaryPdf(selectedStudyLevel, levelLessons, {
                      term: t,
                      onProgress: (cur, tot) =>
                        setPdfProgress(`${TERM_LABELS[t]} (${cur}/${tot})...`),
                    });
                  } finally {
                    setPdfProgress(null);
                  }
                }}
                className="tactile-press py-2 px-1.5 rounded-xl border text-[11px] font-bold transition disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                PDF {TERM_LABELS[t].replace('الفصل ', 'ف')}
              </button>
            ))}
          </div>
        </div>

        {selectedStudyLevel === 3 && (
          <div
            className="pt-1.5 border-t flex items-center justify-between gap-2 text-[11px]"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <span style={{ color: 'var(--text-secondary)' }}>
              النسخة المختصرة السريعة للأستاذ (PDF جاهز):
            </span>
            <a
              href="/assets/islamic/docs/summary-3as-charef.pdf"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => playFeedback('tap')}
              className="font-bold hover:underline inline-flex items-center gap-1"
              style={{ color: 'var(--accent-islamic-text)' }}
            >
              <Download className="w-3 h-3" />
              <span>فتح الملف المرجعي</span>
            </a>
          </div>
        )}
      </GlassCard>

      {/* أوضاع المراجعة داخل المستوى */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {(
          [
            ['lessons', `الدروس (${totalCount})`],
            ['flashcards', `الاستذكار (${allFlashcards.length})`],
            ['review', `ملخص سريع (${allReviews.length})`],
          ] as const
        ).map(([mode, label]) => {
          const active = viewMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => {
                playFeedback('tap');
                setViewMode(mode);
              }}
              style={
                active
                  ? {
                      background: 'var(--btn-gold-bg)',
                      color: 'var(--btn-gold-text)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
              className="tactile-press py-2 rounded-xl text-xs font-bold transition"
            >
              {label}
            </button>
          );
        })}
      </div>

      {loadErr && <StatusAlert type="error" message={loadErr} />}

      {loadingData ? (
        <LoadingSkeletonList count={4} />
      ) : viewMode === 'lessons' ? (
        <>
          {/* البحث والتصفية السريعة */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 absolute right-3.5 top-3.5 pointer-events-none"
                style={{ color: 'var(--accent-gold)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم الدرس، مصطلح، حكم شرعي، أو آية..."
                className="glass-input w-full rounded-xl pr-10 pl-3.5 py-2.5 text-xs sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  ['all', 'الكل'],
                  ['pending', 'قيد المراجعة'],
                  ['done', 'المكتملة ✓'],
                  ['fav', 'المفضلة ♥'],
                ] as const
              ).map(([id, lbl]) => {
                const active = filterMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      setFilterMode(id);
                    }}
                    style={
                      active
                        ? {
                            background: 'var(--btn-emerald-bg)',
                            color: 'var(--btn-emerald-text)',
                            borderColor: 'var(--accent-islamic-border)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface-subtle)',
                            color: 'var(--text-secondary)',
                            borderColor: 'var(--border-subtle)',
                          }
                    }
                    className="tactile-press shrink-0 rounded-full px-3 py-1 text-xs font-semibold border transition"
                  >
                    {lbl}
                  </button>
                );
              })}

              <span className="text-xs opacity-40 px-1">|</span>

              {([0, 1, 2, 3] as const).map((t) => {
                const active = termFilter === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      setTermFilter(t);
                    }}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-gold-soft)',
                            color: 'var(--accent-gold-text)',
                            borderColor: 'var(--border-gold)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface-subtle)',
                            color: 'var(--text-secondary)',
                            borderColor: 'var(--border-subtle)',
                          }
                    }
                    className="tactile-press shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition"
                  >
                    {t === 0 ? 'كل الفصول' : TERM_LABELS[t]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredLessons.map((lesson) => {
              const key = `${selectedStudyLevel}:${lesson.id}`;
              const isDone = Boolean(doneMap[key]);
              const isFav = Boolean(favMap[key]);

              return (
                <GlassCard
                  key={lesson.id}
                  goldBorder={isDone}
                  onClick={() => openLessonReader(selectedStudyLevel, lesson.id)}
                  className="p-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl border flex items-center justify-center font-display text-xs font-extrabold shrink-0"
                        style={
                          isDone
                            ? {
                                backgroundColor: 'var(--success-bg)',
                                borderColor: 'var(--success-border)',
                                color: 'var(--success-badge)',
                              }
                            : {
                                backgroundColor: 'var(--accent-islamic-soft)',
                                borderColor: 'var(--accent-islamic-border)',
                                color: 'var(--accent-islamic-text)',
                              }
                        }
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          String(lesson.id).padStart(2, '0')
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: 'var(--bg-surface-subtle)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {TERM_LABELS[lesson.term]}
                          </span>
                          {lesson.lesson.field && (
                            <span
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                              style={{
                                backgroundColor: 'var(--accent-gold-soft)',
                                color: 'var(--accent-gold-text)',
                              }}
                            >
                              {lesson.lesson.field}
                            </span>
                          )}
                        </div>

                        <h3 className="font-display text-sm font-bold leading-snug">
                          {lesson.display}
                        </h3>

                        <div
                          className="flex flex-wrap items-center gap-2 text-[11px]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {lesson.qcm && lesson.qcm.length > 0 && (
                            <span>• {lesson.qcm.length} سؤال QCM</span>
                          )}
                          {lesson.bac && lesson.bac.length > 0 && (
                            <span style={{ color: 'var(--accent-gold-text)' }}>
                              • {lesson.bac.length} سؤال بكالوريا
                            </span>
                          )}
                          {lesson.exams && lesson.exams.length > 0 && (
                            <span>• تطبيق ونموذج فرض</span>
                          )}
                          {lesson.youtubeId && (
                            <span
                              className="inline-flex items-center gap-0.5 font-semibold"
                              style={{ color: '#EF4444' }}
                            >
                              <PlayCircle className="w-3 h-3" />
                              <span>فيديو مدمج</span>
                            </span>
                          )}
                          <span style={{ color: 'var(--accent-islamic-text)' }}>
                            • ملخص واستذكار خاص
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleToggleFavInList(e, lesson.id)}
                      aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                      className="tactile-press p-2 rounded-xl border shrink-0"
                      style={{
                        backgroundColor: isFav ? 'var(--error-bg)' : 'var(--bg-surface-subtle)',
                        borderColor: isFav ? 'var(--error-border)' : 'var(--border-subtle)',
                        color: isFav ? 'var(--error-badge)' : 'var(--text-secondary)',
                      }}
                    >
                      <Heart className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </GlassCard>
              );
            })}

            {filteredLessons.length === 0 && (
              <GlassCard className="p-6 text-center text-xs">
                <span style={{ color: 'var(--text-secondary)' }}>
                  لا توجد دروس تطابق معايير البحث أو التصفية الحالية.
                </span>
              </GlassCard>
            )}
          </div>
        </>
      ) : viewMode === 'flashcards' ? (
        <div className="space-y-3">
          {/* اختيار درس محدد لعرض بطاقات استذكاره الخاصة فقط */}
          <GlassCard className="p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label
                htmlFor="flashcards-lesson-picker"
                className="font-display text-xs font-extrabold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                اختر الدرس لعرض بطاقات الاستذكار الخاصة به:
              </label>
              <button
                type="button"
                onClick={() => openLessonReader(selectedStudyLevel, selectedExtraLessonId)}
                className="tactile-press text-[11px] font-bold hover:underline"
                style={{ color: 'var(--accent-islamic-text)' }}
              >
                فتح صفحة هذا الدرس ←
              </button>
            </div>
            <select
              id="flashcards-lesson-picker"
              value={selectedExtraLessonId}
              onChange={(e) => {
                playFeedback('tap');
                setSelectedExtraLessonId(Number(e.target.value));
              }}
              className="glass-input w-full rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold"
            >
              {levelLessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.display}
                </option>
              ))}
            </select>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              كل درس يحتوي أيضاً على تبويب «استذكار» مخصص له مباشرة داخل صفحته.
            </p>
          </GlassCard>

          <SingleLessonFlashcardsDeck
            cards={selectedLessonFlashcards}
            lessonTitle={
              levelLessons.find((l) => l.id === selectedExtraLessonId)?.display
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {/* اختيار درس محدد لعرض ملخصه السريع الخاص فقط */}
          <GlassCard className="p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label
                htmlFor="review-lesson-picker"
                className="font-display text-xs font-extrabold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                اختر الدرس لعرض ملخصه السريع المستقل (6 محاور):
              </label>
              <button
                type="button"
                onClick={() => openLessonReader(selectedStudyLevel, selectedExtraLessonId)}
                className="tactile-press text-[11px] font-bold hover:underline"
                style={{ color: 'var(--accent-islamic-text)' }}
              >
                فتح صفحة هذا الدرس ←
              </button>
            </div>
            <select
              id="review-lesson-picker"
              value={selectedExtraLessonId}
              onChange={(e) => {
                playFeedback('tap');
                setSelectedExtraLessonId(Number(e.target.value));
              }}
              className="glass-input w-full rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold"
            >
              {levelLessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.display}
                </option>
              ))}
            </select>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              تم تخصيص ملخص سريع مستقل لكل درس داخل صفحته وفق التدرج الوزاري الرسمي.
            </p>
          </GlassCard>

          {selectedLessonReview ? (
            <SingleLessonQuickSummaryCard
              rev={selectedLessonReview}
              onOpenLesson={() =>
                openLessonReader(
                  selectedStudyLevel,
                  selectedLessonReview.lessonId || selectedExtraLessonId,
                )
              }
            />
          ) : (
            <GlassCard className="p-6 text-center text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>
                لا يوجد ملخص سريع لهذا الدرس بعد.
              </span>
            </GlassCard>
          )}
        </div>
      )}

      <SupervisorFooter />
    </div>
  );
};

// =========================================================
// شاشة قراءة الدرس التفاعلية (Lesson Reader)
// =========================================================
export const IslamicLessonReaderScreen: React.FC = () => {
  const {
    selectedStudyLevel,
    selectedLessonId,
    openLessonReader,
    navigate,
    groups,
    selectGroupForDetails,
  } = useApp();
  const { playFeedback } = useTheme();

  const [lessons, setLessons] = useState<IslamicCurriculumLesson[]>([]);
  const [readerExtras, setReaderExtras] = useState<IslamicStudyExtras | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    'lesson' | 'summary' | 'flashcards' | 'map' | 'rulings' | 'qcm' | 'bac'
  >('lesson');
  const [fontScale, setFontScale] = useState<ReaderFontScale>(() => getReaderFontScale());
  const [done, setDone] = useState(false);
  const [fav, setFav] = useState(false);
  const [mapViewMode, setMapViewMode] = useState<'interactive' | 'image'>('interactive');
  const [zoomedMapOpen, setZoomedMapOpen] = useState(false);
  const [downloadingMap, setDownloadingMap] = useState(false);
  const [lessonPdfBusy, setLessonPdfBusy] = useState<string | null>(null);
  const [readerSyncVersion, setReaderSyncVersion] = useState(0);
  const [rulingChecks, setRulingChecks] = useState<Record<string, boolean>>(() =>
    getRulingChecksMap(),
  );

  useEffect(() => {
    return subscribeCurriculumUpdates(() => {
      setReaderSyncVersion((v) => v + 1);
    });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setActiveTab('lesson');
    setMapViewMode(selectedStudyLevel === 3 ? 'image' : 'interactive');
    setZoomedMapOpen(false);

    Promise.all([
      loadIslamicLevelLessons(selectedStudyLevel, { forceRefresh: readerSyncVersion > 0 }),
      loadIslamicStudyExtras(),
    ])
      .then(([list, extrasData]) => {
        if (!active) return;
        setLessons(list);
        setReaderExtras(extrasData);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    setDone(isLessonCompleted(selectedStudyLevel, selectedLessonId));
    setFav(isLessonFavorite(selectedStudyLevel, selectedLessonId));

    return () => {
      active = false;
    };
  }, [selectedStudyLevel, selectedLessonId, readerSyncVersion]);

  const currentIdx = lessons.findIndex((l) => l.id === selectedLessonId);
  const lesson = currentIdx >= 0 ? lessons[currentIdx] : lessons[0];

  const lessonReview = useMemo(() => {
    if (!lesson || !readerExtras) return null;
    const list = readerExtras.review[String(selectedStudyLevel) as '1' | '2' | '3'] || [];
    return list.find((r) => r.lessonId === lesson.id) || null;
  }, [lesson, readerExtras, selectedStudyLevel]);

  const lessonFlashcards = useMemo(() => {
    if (!lesson || !readerExtras) return [];
    const list = readerExtras.flashcards[String(selectedStudyLevel) as '1' | '2' | '3'] || [];
    return list.filter((c) => c.lessonId === lesson.id);
  }, [lesson, readerExtras, selectedStudyLevel]);

  // ملاحظة حرجة: يجب استدعاء جميع React Hooks قبل أي return شرطي لمنع خطأ React #310
  const mappedChallengeGroup = useMemo(() => {
    if (selectedStudyLevel !== 3 || !lesson) return null;
    const targetCode =
      lesson.id >= 1 && lesson.id <= 8
        ? `G0${lesson.id}`
        : lesson.id >= 9 && lesson.id <= 18
          ? `G${lesson.id + 5}`
          : null;
    if (!targetCode) return null;
    return (groups || []).find((g) => g.code.toUpperCase() === targetCode) || null;
  }, [selectedStudyLevel, lesson, groups]);

  const handleScale = (dir: 1 | -1) => {
    playFeedback('tap');
    const idx = FONT_SCALES.indexOf(fontScale);
    const nextIdx = Math.min(FONT_SCALES.length - 1, Math.max(0, idx + dir));
    const next = FONT_SCALES[nextIdx];
    setFontScale(next);
    saveReaderFontScale(next);
  };

  const handleToggleDone = () => {
    if (!lesson) return;
    const next = toggleLessonCompleted(selectedStudyLevel, lesson.id);
    setDone(next);
    playFeedback(next ? 'success' : 'tap');
  };

  const handleToggleFav = () => {
    if (!lesson) return;
    playFeedback('tap');
    setFav(toggleLessonFavorite(selectedStudyLevel, lesson.id));
  };

  if (loading) {
    return <LoadingSkeletonList count={3} />;
  }

  if (!lesson) {
    return (
      <GlassCard className="p-6 text-center space-y-3">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          لم يتم العثور على الدرس المطلوب.
        </p>
        <ActionButton variant="emerald" onClick={() => navigate('islamic_lessons')}>
          <span>العودة لقائمة الدروس</span>
        </ActionButton>
      </GlassCard>
    );
  }

  const lessonBody = lesson.lesson || { kind: 'blocks' as const, blocks: [], sections: [] };
  const safeBlocks = Array.isArray(lessonBody.blocks) ? lessonBody.blocks : [];
  const safeSections = Array.isArray(lessonBody.sections) ? lessonBody.sections : [];
  const safeRulings = Array.isArray(lesson.rulings) ? lesson.rulings : [];
  const safeApps = Array.isArray(lesson.applications) ? lesson.applications : [];
  const safeQcm = Array.isArray(lesson.qcm) ? lesson.qcm : [];
  const safeExams = Array.isArray(lesson.exams) ? lesson.exams : [];
  const safeBac = Array.isArray(lesson.bac) ? lesson.bac : [];
  const safeTables = Array.isArray(lesson.comparisonTables) ? lesson.comparisonTables : [];
  const safeMindMapTree = Array.isArray(lesson.mindMapTree) ? lesson.mindMapTree : [];

  const hasRulings = safeRulings.length > 0;
  const hasApps = safeApps.length > 0;
  const hasQcm = safeQcm.length > 0;
  const hasExams = safeExams.length > 0;
  const hasBac = selectedStudyLevel === 3 && safeBac.length > 0;

  const handleTestUnderstanding = () => {
    playFeedback('tap');
    if (mappedChallengeGroup) {
      selectGroupForDetails(mappedChallengeGroup);
      return;
    }
    if (hasQcm || hasExams) {
      setActiveTab('qcm');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (hasApps || hasRulings) {
      setActiveTab('rulings');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    navigate('groups');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playFeedback('tap');
            navigate('islamic_lessons');
          }}
          style={{ color: 'var(--accent-gold-text)' }}
          className="tactile-press inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
        >
          <ArrowRight className="w-4 h-4" />
          <span>قائمة الدروس</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleScale(-1)}
            disabled={fontScale === 'sm'}
            className="tactile-press px-2.5 py-1 rounded-lg border text-xs font-bold disabled:opacity-45"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
            title="تصغير الخط"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => handleScale(1)}
            disabled={fontScale === 'xl'}
            className="tactile-press px-2.5 py-1 rounded-lg border text-xs font-bold disabled:opacity-45"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
            title="تكبير الخط"
          >
            A+
          </button>
          <button
            type="button"
            disabled={lessonPdfBusy !== null}
            onClick={async () => {
              if (!lesson || lessonPdfBusy !== null) return;
              playFeedback('tap');
              setLessonPdfBusy('PDF...');
              try {
                await exportLessonSummaryPdf(lesson, (c, t) =>
                  setLessonPdfBusy(`${c}/${t}`),
                );
              } finally {
                setLessonPdfBusy(null);
              }
            }}
            className="tactile-press inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold disabled:opacity-60"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--border-gold)',
              color: 'var(--accent-gold-text)',
            }}
            title="تحميل ملخص هذا الدرس بصيغة PDF"
          >
            {lessonPdfBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>{lessonPdfBusy || 'PDF'}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleFav}
            className="tactile-press p-1.5 rounded-lg border"
            style={{
              backgroundColor: fav ? 'var(--error-bg)' : 'var(--bg-surface-subtle)',
              borderColor: fav ? 'var(--error-border)' : 'var(--border-subtle)',
              color: fav ? 'var(--error-badge)' : 'var(--text-secondary)',
            }}
            title="إضافة للمفضلة"
          >
            <Heart className="w-4 h-4" fill={fav ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <IslamicArchBanner
        backgroundImage="/images/portals/lessons-hub.webp"
        badge={`الوحدة ${String(lesson.id).padStart(2, '0')} • ${TERM_LABELS[lesson.term] || 'الفصل الدراسي'}`}
        title={lessonBody.fullTitle || lessonBody.title || lesson.display}
        subtitle={`إعداد وإشراف: الأستاذ شارف زكرياء${lessonBody.field ? ` • الميدان: ${lessonBody.field}` : ''}`}
      >
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={handleToggleDone}
            className="tactile-press inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold transition shadow-sm"
            style={
              done
                ? {
                    backgroundColor: 'var(--success-bg)',
                    borderColor: 'var(--success-border)',
                    color: 'var(--success-badge)',
                  }
                : {
                    backgroundColor: 'var(--bg-card-elevated)',
                    borderColor: 'var(--border-gold)',
                    color: 'var(--accent-gold-text)',
                  }
            }
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{done ? 'تمت مراجعة هذا الدرس ✓' : 'أتممت مراجعة هذا الدرس'}</span>
          </button>
        </div>
      </IslamicArchBanner>

      {/* تبويبات أقسام الدرس — مع تبويبي «ملخص سريع» و«استذكار» مستقلّين لهذا الدرس فقط */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            ['lesson', 'متن الدرس', <BookOpen className="w-3.5 h-3.5" />],
            ...(lessonReview
              ? [['summary', 'ملخص سريع', <FileText className="w-3.5 h-3.5" />] as const]
              : []),
            ...(lessonFlashcards.length > 0
              ? [
                  [
                    'flashcards',
                    `استذكار (${lessonFlashcards.length})`,
                    <RotateCw className="w-3.5 h-3.5" />,
                  ] as const,
                ]
              : []),
            ['map', 'المخطط الذهني', <GitBranch className="w-3.5 h-3.5" />],
            ...(hasRulings
              ? [['rulings', 'الأحكام والفوائد', <ListChecks className="w-3.5 h-3.5" />] as const]
              : hasApps
                ? [['rulings', 'التطبيقات المحلولة', <ListChecks className="w-3.5 h-3.5" />] as const]
                : []),
            ...(hasQcm
              ? [['qcm', `تدريب QCM (${lesson.qcm?.length})`, <Sparkles className="w-3.5 h-3.5" />] as const]
              : hasExams
                ? [['qcm', 'نماذج الاختبارات', <Layers className="w-3.5 h-3.5" />] as const]
                : []),
            ...(hasBac
              ? [['bac', `أسئلة البكالوريا (${lesson.bac?.length})`, <Award className="w-3.5 h-3.5" />] as const]
              : []),
          ] as Array<readonly [typeof activeTab, string, React.ReactNode]>
        ).map(([tabId, label, ic]) => {
          const active = activeTab === tabId;
          return (
            <button
              key={tabId}
              type="button"
              onClick={() => {
                playFeedback('tap');
                setActiveTab(tabId);
              }}
              style={
                active
                  ? {
                      background: 'var(--btn-emerald-bg)',
                      color: 'var(--btn-emerald-text)',
                      borderColor: 'var(--accent-islamic-border)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-subtle)',
                      color: 'var(--text-secondary)',
                      borderColor: 'var(--border-subtle)',
                    }
              }
              className="tactile-press shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition"
            >
              {ic}
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* محتوى التبويب المختار */}
      {activeTab === 'lesson' && (() => {
        const primaryBlocks = safeBlocks.filter((b) => !isDetailedExplanationTitle(b?.title));
        const explanationBlocks =
          primaryBlocks.length > 0
            ? safeBlocks.filter((b) => isDetailedExplanationTitle(b?.title))
            : [];
        const orderedPrimaryBlocks =
          primaryBlocks.length > 0 ? primaryBlocks : safeBlocks;

        const primarySections = safeSections.filter((s) => !isDetailedExplanationTitle(s?.title));
        const explanationSections =
          primarySections.length > 0
            ? safeSections.filter((s) => isDetailedExplanationTitle(s?.title))
            : [];
        const orderedPrimarySections =
          primarySections.length > 0 ? primarySections : safeSections;

        return (
          <div className="space-y-3.5">
            {/* 1. السندات الشرعية والعناصر الرسمية المنظّمة للدرس أولاً */}
            {lessonBody.kind === 'blocks'
              ? orderedPrimaryBlocks.map((block, bIdx) => (
                  <GlassCard key={`p-${bIdx}`} className="p-4 space-y-2.5">
                    <h3
                      className="font-display text-sm sm:text-base font-extrabold pr-3 border-r-4"
                      style={{
                        borderRightColor: 'var(--accent-islamic)',
                        color: 'var(--accent-islamic-text)',
                      }}
                    >
                      {block?.title || ''}
                    </h3>
                    <RichIslamicText
                      text={(Array.isArray(block?.lines) ? block.lines : []).join('\n')}
                      fontScale={fontScale}
                    />
                  </GlassCard>
                ))
              : orderedPrimarySections.map((sec, sIdx) => (
                  <GlassCard key={`ps-${sIdx}`} className="p-4 space-y-2.5">
                    <div
                      className="pr-3 border-r-4"
                      style={{ borderRightColor: 'var(--accent-islamic)' }}
                    >
                      <h3
                        className="font-display text-sm sm:text-base font-extrabold"
                        style={{ color: 'var(--accent-islamic-text)' }}
                      >
                        {sec?.title || ''}
                      </h3>
                      {sec?.subtitle && (
                        <p className="text-[11px]" style={{ color: 'var(--accent-gold-text)' }}>
                          {sec.subtitle}
                        </p>
                      )}
                    </div>
                    <RichIslamicText text={sec?.content || ''} fontScale={fontScale} />
                  </GlassCard>
                ))}

            {safeTables.map((tbl, tIdx) => (
              <IslamicComparisonTableView key={tIdx} table={tbl} />
            ))}

            {/* 2. شريط الوصول السريع للملخص السريع والاستذكار الخاص بهذا الدرس */}
            {(lessonReview || lessonFlashcards.length > 0) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {lessonReview && (
                  <GlassCard
                    goldBorder
                    onClick={() => {
                      setActiveTab('summary');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-3.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-gold-soft)',
                          borderColor: 'var(--border-gold)',
                          color: 'var(--accent-gold-text)',
                        }}
                      >
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-xs font-extrabold">
                          الملخص السريع لهذا الدرس
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          6 محاور مرتبة وفق التدرج الوزاري
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-[11px] font-bold shrink-0"
                      style={{ color: 'var(--accent-gold-text)' }}
                    >
                      عرض ←
                    </span>
                  </GlassCard>
                )}

                {lessonFlashcards.length > 0 && (
                  <GlassCard
                    goldBorder
                    onClick={() => {
                      setActiveTab('flashcards');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-3.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: 'var(--accent-islamic-soft)',
                          borderColor: 'var(--accent-islamic-border)',
                          color: 'var(--accent-islamic-text)',
                        }}
                      >
                        <RotateCw className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-xs font-extrabold">
                          استذكار خاص بهذا الدرس
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {lessonFlashcards.length} بطاقة مراجعة تفاعلية متنوعة
                        </div>
                      </div>
                    </div>
                    <span
                      className="text-[11px] font-bold shrink-0"
                      style={{ color: 'var(--accent-islamic-text)' }}
                    >
                      ابدأ ←
                    </span>
                  </GlassCard>
                )}
              </div>
            )}

            {/* بطاقة اختبر فهمك في هذا الدرس */}
            <GlassCard goldBorder className="p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="space-y-0.5">
                  <div
                    className="text-[11px] font-bold flex items-center gap-1"
                    style={{ color: 'var(--accent-gold-text)' }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {mappedChallengeGroup
                        ? `مجموعة التحدي ${mappedChallengeGroup.code} • ${mappedChallengeGroup.questionCount} سؤالاً`
                        : hasQcm
                          ? `تدريب تفاعلي فوري • ${lesson.qcm?.length} سؤالاً`
                          : 'تقييم ومراجعة الدرس'}
                    </span>
                  </div>
                  <h4
                    className="font-display text-sm font-extrabold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    هل أتممت استيعاب هذا الدرس؟
                  </h4>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    اختبر معلوماتك الآن مع التصحيح والتعليل التربوي وإرسال نتيجتك للأستاذ شارف زكرياء.
                  </p>
                </div>
              </div>
              <ActionButton variant="gold" fullWidth onClick={handleTestUnderstanding}>
                <Sparkles className="w-4 h-4" />
                <span>اختبر فهمك في هذا الدرس</span>
              </ActionButton>
            </GlassCard>

            {/* 3. في آخر الدرس: الشرح التفصيلي والشرح المرئي (فيديو يوتيوب المدمج) */}
            {(explanationBlocks.length > 0 ||
              explanationSections.length > 0 ||
              (lesson.youtubeId && lesson.youtubeTitle && lesson.youtubeChannel)) && (
              <div
                className="space-y-3 pt-3 border-t"
                style={{ borderColor: 'var(--border-gold)' }}
              >
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h3
                    className="font-display text-sm sm:text-base font-extrabold flex items-center gap-2"
                    style={{ color: 'var(--accent-gold-text)' }}
                  >
                    <PlayCircle className="w-4 h-4 text-red-500" />
                    <span>الشرح التفصيلي والمرئي للدرس</span>
                  </h3>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    خاتمة الدرس
                  </span>
                </div>

                {explanationBlocks.map((block, bIdx) => (
                  <GlassCard key={`exp-${bIdx}`} className="p-4 space-y-2.5">
                    <h4
                      className="font-display text-sm sm:text-base font-extrabold pr-3 border-r-4"
                      style={{
                        borderRightColor: 'var(--accent-gold)',
                        color: 'var(--accent-gold-text)',
                      }}
                    >
                      {block?.title || ''}
                    </h4>
                    <RichIslamicText
                      text={(Array.isArray(block?.lines) ? block.lines : []).join('\n')}
                      fontScale={fontScale}
                    />
                  </GlassCard>
                ))}

                {explanationSections.map((sec, sIdx) => (
                  <GlassCard key={`exps-${sIdx}`} className="p-4 space-y-2.5">
                    <div
                      className="pr-3 border-r-4"
                      style={{ borderRightColor: 'var(--accent-gold)' }}
                    >
                      <h4
                        className="font-display text-sm sm:text-base font-extrabold"
                        style={{ color: 'var(--accent-gold-text)' }}
                      >
                        {sec?.title || ''}
                      </h4>
                      {sec?.subtitle && (
                        <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {sec.subtitle}
                        </p>
                      )}
                    </div>
                    <RichIslamicText text={sec?.content || ''} fontScale={fontScale} />
                  </GlassCard>
                ))}

                {lesson.youtubeId && lesson.youtubeTitle && lesson.youtubeChannel && (
                  <LessonYouTubeCard
                    youtubeId={lesson.youtubeId}
                    youtubeUrl={lesson.youtubeUrl}
                    youtubeTitle={lesson.youtubeTitle}
                    youtubeChannel={lesson.youtubeChannel}
                    badgeLabel="شرح الدرس بالفيديو (مدمج)"
                  />
                )}
              </div>
            )}
          </div>
        );
      })()}

      {activeTab === 'summary' && (
        <div className="space-y-3">
          {lessonReview ? (
            <SingleLessonQuickSummaryCard rev={lessonReview} />
          ) : (
            <GlassCard className="p-6 text-center text-xs">
              <span style={{ color: 'var(--text-secondary)' }}>
                لا يتوفر ملخص سريع لهذا الدرس حالياً.
              </span>
            </GlassCard>
          )}
        </div>
      )}

      {activeTab === 'flashcards' && (
        <SingleLessonFlashcardsDeck
          cards={lessonFlashcards}
          lessonTitle={lesson.display}
        />
      )}

      {activeTab === 'map' && (
        <div className="space-y-3">
          {/* للثالثة ثانوي (أو أي درس أضاف له الأستاذ صورة مخطط نظيفة): التبديل بين المخطط المصوّر والمخطط التفاعلي */}
          {lesson.mindmapImage && (
            <div
              className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-gold)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  setMapViewMode('image');
                }}
                style={
                  mapViewMode === 'image'
                    ? {
                        background: 'var(--btn-gold-bg)',
                        color: 'var(--btn-gold-text)',
                      }
                    : { color: 'var(--text-secondary)' }
                }
                className="tactile-press py-2 px-2 rounded-xl text-xs font-bold transition"
              >
                المخطط المصوّر (تكبير)
              </button>
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  setMapViewMode('interactive');
                }}
                style={
                  mapViewMode === 'interactive'
                    ? {
                        background: 'var(--btn-emerald-bg)',
                        color: 'var(--btn-emerald-text)',
                      }
                    : { color: 'var(--text-secondary)' }
                }
                className="tactile-press py-2 px-2 rounded-xl text-xs font-bold transition"
              >
                المخطط التفاعلي (+ اختبر حفظك)
              </button>
            </div>
          )}

          {lesson.mindmapImage && mapViewMode === 'image' ? (
            <>
              <GlassCard className="p-2.5 sm:p-3 space-y-2">
                <div
                  className="relative overflow-hidden rounded-xl border"
                  style={{
                    borderColor: 'var(--border-gold)',
                    backgroundColor: '#ffffff',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      playFeedback('tap');
                      setZoomedMapOpen(true);
                    }}
                    className="block w-full focus:outline-none group"
                    aria-label="تكبير المخطط الذهني"
                  >
                    <img
                      src={lesson.mindmapImage}
                      alt={`المخطط الذهني: ${lesson.display}`}
                      loading="lazy"
                      className="w-full h-auto object-contain block"
                    />
                    <span
                      className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-md border"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-gold)',
                        color: 'var(--accent-gold-text)',
                      }}
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>تكبير</span>
                    </span>
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px]">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    مخطط الوحدة المصوّر • إعداد الأستاذ شارف زكرياء
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={downloadingMap}
                      onClick={async () => {
                        if (!lesson.mindmapImage || downloadingMap) return;
                        playFeedback('tap');
                        setDownloadingMap(true);
                        try {
                          await downloadSignedImage(
                            lesson.mindmapImage,
                            `مخطط_${lesson.display}`,
                          );
                        } finally {
                          setDownloadingMap(false);
                        }
                      }}
                      className="tactile-press inline-flex items-center gap-1 font-bold hover:underline disabled:opacity-60"
                      style={{ color: 'var(--accent-gold-text)' }}
                    >
                      {downloadingMap ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>{downloadingMap ? 'جاري التجهيز...' : 'تحميل صورة'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playFeedback('tap');
                        setZoomedMapOpen(true);
                      }}
                      className="tactile-press font-bold hover:underline"
                      style={{ color: 'var(--accent-islamic-text)' }}
                    >
                      عرض وتكبير
                    </button>
                  </div>
                </div>
              </GlassCard>

              <SignedImageLightbox
                open={zoomedMapOpen}
                src={lesson.mindmapImage}
                title={`المخطط الذهني: ${lesson.display}`}
                downloadName={`مخطط_${lesson.display}`}
                onClose={() => setZoomedMapOpen(false)}
              />
            </>
          ) : (
            <InteractiveMindMap
              title={lessonBody.fullTitle || lessonBody.title || lesson.display}
              level={selectedStudyLevel}
              branches={safeMindMapTree}
            />
          )}
        </div>
      )}

      {activeTab === 'rulings' && (
        <div className="space-y-3">
          {hasRulings &&
            (lesson.rulings || []).map((grp, gIdx) => (
              <GlassCard key={gIdx} className="p-4 space-y-2.5">
                <h4
                  className="font-display text-sm font-bold pr-2.5 border-r-4"
                  style={{
                    borderRightColor: gIdx === 0 ? 'var(--accent-islamic)' : 'var(--accent-gold)',
                    color: gIdx === 0 ? 'var(--accent-islamic-text)' : 'var(--accent-gold-text)',
                  }}
                >
                  {grp.title}
                </h4>
                <div className="space-y-2">
                  {grp.points.map((pt, pIdx) => (
                    <RulingChecklistRow
                      key={pIdx}
                      point={pt}
                      checksMap={rulingChecks}
                      onToggle={() => {
                        playFeedback('tap');
                        toggleRulingCheck(pt);
                        setRulingChecks(getRulingChecksMap());
                      }}
                    />
                  ))}
                </div>
              </GlassCard>
            ))}

          {!hasRulings &&
            hasApps &&
            (lesson.applications || []).map((app, aIdx) => (
              <CollapsibleModelAnswerCard
                key={aIdx}
                badge={app.title || `تطبيق تقويمي ${aIdx + 1}`}
                question={app.question}
                answer={app.answer}
              />
            ))}
        </div>
      )}

      {activeTab === 'qcm' && (
        <>
          {hasQcm ? (
            <IslamicQcmRunner
              questions={lesson.qcm || []}
              storageKey={`${selectedStudyLevel}:${lesson.id}`}
              title={`الوحدة ${lesson.id}`}
              lessonTitle={`${lesson.display} (${selectedStudyLevel} ثانوي)`}
              groupCode={`QCM-${selectedStudyLevel}AS-U${String(lesson.id).padStart(2, '0')}`}
            />
          ) : (
            <div className="space-y-3">
              {(lesson.exams || []).map((ex, eIdx) => (
                <CollapsibleModelAnswerCard
                  key={eIdx}
                  badge={ex.title || `نموذج اختبار ${eIdx + 1}`}
                  question={ex.question}
                  answer={ex.answer}
                />
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'bac' && hasBac && (
        <div className="space-y-3">
          {(lesson.bac || []).map((b, bIdx) => (
            <CollapsibleModelAnswerCard
              key={bIdx}
              badge={`بكالوريا ${b.year} • الموضوع ${b.subject === 1 ? 'الأول' : 'الثاني'}`}
              officialBadge={b.official ? 'إجابة نموذجية رسمية' : 'إجابة مقترحة'}
              question={b.question}
              answer={b.answer}
            />
          ))}
        </div>
      )}

      {/* التنقل بين الدروس + إشراف الأستاذ */}
      <div className="grid grid-cols-2 gap-2.5 pt-2">
        <ActionButton
          variant="outline"
          disabled={currentIdx <= 0}
          onClick={() => {
            const prevLesson = lessons[currentIdx - 1];
            if (prevLesson) openLessonReader(selectedStudyLevel, prevLesson.id);
          }}
        >
          <span>الدرس السابق</span>
        </ActionButton>
        <ActionButton
          variant="emerald"
          disabled={currentIdx < 0 || currentIdx >= lessons.length - 1}
          onClick={() => {
            const nextLesson = lessons[currentIdx + 1];
            if (nextLesson) openLessonReader(selectedStudyLevel, nextLesson.id);
          }}
        >
          <span>الدرس التالي</span>
        </ActionButton>
      </div>

      <SupervisorFooter />
    </div>
  );
};

const RulingChecklistRow: React.FC<{
  point: string;
  checksMap: Record<string, boolean>;
  onToggle: () => void;
}> = ({ point, checksMap, onToggle }) => {
  const checked = Boolean(checksMap[hashTextKey(point)]);
  return (
    <label
      onClick={onToggle}
      className="tactile-press flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition text-xs font-question leading-relaxed"
      style={
        checked
          ? {
              backgroundColor: 'var(--success-bg)',
              borderColor: 'var(--success-border)',
              color: 'var(--success-text)',
            }
          : {
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }
      }
    >
      <div
        className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5"
        style={
          checked
            ? {
                backgroundColor: 'var(--success-border)',
                borderColor: 'var(--success-border)',
                color: '#FFFFFF',
              }
            : { borderColor: 'var(--border-subtle)' }
        }
      >
        {checked && <CheckCircle2 className="w-3.5 h-3.5" />}
      </div>
      <span className="flex-1">{point}</span>
    </label>
  );
};

export const CollapsibleModelAnswerCard: React.FC<{
  badge: string;
  officialBadge?: string;
  question: string;
  answer: string;
}> = ({ badge, officialBadge, question, answer }) => {
  const { playFeedback } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <GlassCard className="p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span
          className="text-[11px] font-bold px-2.5 py-0.5 rounded-full border"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--border-gold)',
            color: 'var(--accent-gold-text)',
          }}
        >
          {badge}
        </span>
        {officialBadge && (
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
            style={{
              backgroundColor: 'var(--accent-islamic-soft)',
              borderColor: 'var(--accent-islamic-border)',
              color: 'var(--accent-islamic-text)',
            }}
          >
            {officialBadge}
          </span>
        )}
      </div>

      <p className="font-question text-xs sm:text-sm font-semibold leading-relaxed whitespace-pre-line">
        {question}
      </p>

      <button
        type="button"
        onClick={() => {
          playFeedback('tap');
          setOpen((v) => !v);
        }}
        className="tactile-press w-full flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--accent-islamic-text)',
        }}
      >
        <span>{open ? 'إخفاء الإجابة النموذجية' : 'عرض الإجابة النموذجية'}</span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>

      {open && (
        <div
          className="animate-fade-slide-up rounded-xl border p-3.5 text-xs font-question leading-relaxed whitespace-pre-line"
          style={{
            backgroundColor: 'var(--success-bg)',
            borderColor: 'var(--success-border)',
            color: 'var(--success-text)',
          }}
        >
          {answer}
        </div>
      )}
    </GlassCard>
  );
};
