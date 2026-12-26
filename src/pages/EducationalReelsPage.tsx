import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  ChevronDown,
  Flame,
  Heart,
  Lightbulb,
  Share2,
  Shuffle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import { ConfettiBurst } from '../components/MicroInteractions';
import {
  EDUCATIONAL_REELS,
  type EducationalReelCard,
} from '../data/reels';
import {
  DAILY_REELS_GOAL,
  getDailyStreakState,
  getReelsInteractions,
  recordReelViewed,
  toggleReelBookmark,
  toggleReelLike,
} from '../services/dailyStreak';
import {
  loadLiveEducationalReels,
  subscribeReelsUpdates,
} from '../services/reelsCms';
import { speakReelCard, stopArabicSpeech } from '../utils/arabicSpeech';

type ReelFilter = 'all' | 'bookmarked';

export const EducationalReelsPage: React.FC = () => {
  const { navigate } = useApp();
  const { playFeedback } = useTheme();
  const [allReels, setAllReels] = useState<EducationalReelCard[]>(() => EDUCATIONAL_REELS);
  const [filter, setFilter] = useState<ReelFilter>('all');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [shuffled, setShuffled] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [interactions, setInteractions] = useState(() => getReelsInteractions());
  const [streak, setStreak] = useState(() => getDailyStreakState());
  const [activeIndex, setActiveIndex] = useState(0);
  const [speakingReelId, setSpeakingReelId] = useState<string | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // تحميل البطاقات المباشرة من Supabase (مع Fallback محلي آمن) والاستماع للتحديثات الفورية من لوحة الأستاذ
  useEffect(() => {
    let mounted = true;
    const refresh = (forceRefresh = false) => {
      void loadLiveEducationalReels({ includeInactive: false, forceRefresh }).then((list) => {
        const islamicOnly = list.filter((r) => r.subject === 'islamic');
        if (mounted && islamicOnly.length > 0) setAllReels(islamicOnly);
      });
    };
    refresh(false);
    const unsub = subscribeReelsUpdates(() => refresh(true));
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const dynamicIslamicUnits = useMemo(
    () =>
      Array.from(
        new Set(
          allReels
            .map((r) => r.unitLabel)
            .filter(Boolean),
        ),
      ),
    [allReels],
  );

  const visibleReels = useMemo(() => {
    let base: EducationalReelCard[];
    if (filter === 'bookmarked') {
      base = allReels.filter((r) => interactions.bookmarkedIds.includes(r.id));
    } else {
      base = allReels.filter(
        (r) => unitFilter === 'all' || r.unitLabel === unitFilter,
      );
    }

    if (!shuffled) return base;

    // خلط عشوائي مستقر لكل ضغطة زر Shuffle
    const copy = [...base];
    let seed = (shuffleSeed + 1) * 2654435761;
    for (let i = copy.length - 1; i > 0; i -= 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [allReels, filter, unitFilter, shuffled, shuffleSeed, interactions.bookmarkedIds]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  // إيقاف فوري للقراءة الصوتية عند مغادرة شاشة الريلز
  useEffect(() => {
    return () => {
      stopArabicSpeech();
    };
  }, []);

  // إيقاف فوري للقراءة الصوتية عند التمرير إلى بطاقة أخرى أو تغيير الفلتر حتى لا تتداخل الأصوات
  useEffect(() => {
    stopArabicSpeech();
    setSpeakingReelId(null);
  }, [activeIndex, filter, unitFilter, shuffled, shuffleSeed]);

  const handleToggleAudio = (reel: EducationalReelCard) => {
    playFeedback('tap');
    if (speakingReelId === reel.id) {
      stopArabicSpeech();
      setSpeakingReelId(null);
      return;
    }

    setSpeakingReelId(reel.id);
    const started = speakReelCard(reel, {
      onEnd: () => {
        setSpeakingReelId((cur) => (cur === reel.id ? null : cur));
      },
      onError: (msg) => {
        setSpeakingReelId((cur) => (cur === reel.id ? null : cur));
        showToast(msg);
      },
    });
    if (!started) {
      setSpeakingReelId(null);
    }
  };

  // تسجيل مشاهدة البطاقة الحالية وتحديث السلسلة اليومية
  useEffect(() => {
    const current = visibleReels[activeIndex];
    if (!current) return;
    const res = recordReelViewed(current.id);
    setStreak(res.state);
    if (res.justCompletedGoal) {
      setConfettiKey((k) => k + 1);
      playFeedback('success');
      showToast('🔥 أحسنت! أتممت هدفك اليومي وحافظت على سلسلتك!');
    }
  }, [activeIndex, visibleReels, playFeedback]);

  // إعادة التمرير للأعلى عند تبديل الفلتر أو الخلط العشوائي
  useEffect(() => {
    setActiveIndex(0);
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [filter, unitFilter, shuffled, shuffleSeed]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < visibleReels.length) {
      setActiveIndex(idx);
    }
  };

  const handleToggleLike = (id: string) => {
    playFeedback('success');
    setInteractions(toggleReelLike(id));
  };

  const handleToggleBookmark = (id: string) => {
    playFeedback('tap');
    const next = toggleReelBookmark(id);
    setInteractions(next);
    const saved = next.bookmarkedIds.includes(id);
    showToast(saved ? 'تم حفظ البطاقة في المفضلة للمراجعة' : 'تمت إزالة البطاقة من المحفوظات');
  };

  const handleShare = async (reel: EducationalReelCard) => {
    playFeedback('tap');
    const shareText =
      `📌 ${reel.title}\n` +
      (reel.highlight ? `${reel.highlight}\n` : '') +
      `${reel.body}\n` +
      `💡 نصيحة البكالوريا: ${reel.bacTip}\n\n` +
      `منصة العلوم الإسلامية للتعليم الثانوي — إشراف الأستاذ شارف زكرياء`;
    const shareUrl = window.location.origin;

    const tgShare = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`;

    try {
      const win = window as unknown as {
        Telegram?: { WebApp?: { openTelegramLink?: (url: string) => void } };
      };
      if (win.Telegram?.WebApp?.openTelegramLink) {
        win.Telegram.WebApp.openTelegramLink(tgShare);
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: reel.title, text: shareText, url: shareUrl });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        showToast('تم نسخ المعلومة جاهزة للمشاركة!');
        return;
      }
    } catch {
      // الرجوع لفتح رابط مشاركة تيليغرام
    }
    window.open(tgShare, '_blank', 'noopener,noreferrer');
  };

  const scrollToNext = () => {
    const el = containerRef.current;
    if (!el) return;
    const nextIdx = Math.min(visibleReels.length - 1, activeIndex + 1);
    el.scrollTo({ top: nextIdx * el.clientHeight, behavior: 'smooth' });
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 flex flex-col max-w-2xl mx-auto"
      style={{
        height: '100dvh',
        backgroundColor: 'var(--bg-page)',
        backgroundImage: 'var(--bg-page-gradient)',
        color: 'var(--text-primary)',
      }}
    >
      <ConfettiBurst burstKey={confettiKey} intense />

      {/* الشريط العلوي المثبّت للريلز */}
      <div
        className="shrink-0 z-20 px-3 pb-2 border-b backdrop-blur-xl space-y-2"
        style={{
          paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
          backgroundColor: 'var(--bg-header)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              playFeedback('tap');
              navigate('home');
            }}
            className="tactile-press inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--accent-gold-text)',
            }}
          >
            <ArrowRight className="w-4 h-4" />
            <span>الرئيسية</span>
          </button>

          <div className="text-center">
            <h1 className="font-display text-xs sm:text-sm font-extrabold">
              ريلز المراجعة السريعة
            </h1>
            <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              إشراف الأستاذ شارف زكرياء • {visibleReels.length > 0 ? `${activeIndex + 1}/${visibleReels.length}` : '0'}
            </p>
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-extrabold"
            style={{
              backgroundColor: streak.todayGoalCompleted
                ? 'var(--success-bg)'
                : 'var(--accent-gold-soft)',
              borderColor: streak.todayGoalCompleted
                ? 'var(--success-border)'
                : 'var(--border-gold)',
              color: streak.todayGoalCompleted
                ? 'var(--success-badge)'
                : 'var(--accent-gold-text)',
            }}
          >
            <Flame className="w-3.5 h-3.5 text-orange-500" />
            <span>
              {Math.min(streak.todayReelsViewed, DAILY_REELS_GOAL)}/{DAILY_REELS_GOAL}
            </span>
          </div>
        </div>

        {/* فلاتر المحتوى */}
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['all', `جميع بطاقات العلوم الإسلامية (${allReels.length})`],
              ['bookmarked', `المحفوظات للمراجعة (${interactions.bookmarkedIds.length})`],
            ] as const
          ).map(([id, label]) => {
            const active = filter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  setFilter(id);
                  if (id !== 'all') setUnitFilter('all');
                }}
                className="tactile-press py-1.5 px-2 rounded-xl text-[11px] font-bold border transition truncate"
                style={
                  active
                    ? {
                        background:
                          id === 'all' ? 'var(--btn-emerald-bg)' : 'var(--btn-gold-bg)',
                        color:
                          id === 'all' ? 'var(--btn-emerald-text)' : 'var(--btn-gold-text)',
                        borderColor: 'transparent',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface-subtle)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* شريط التصفية حسب الوحدة + زر العرض العشوائي Shuffle */}
        <div className="flex items-center gap-1.5">
          {filter === 'all' ? (
            <select
              value={unitFilter}
              onChange={(e) => {
                playFeedback('tap');
                setUnitFilter(e.target.value);
              }}
              aria-label="تصفية حسب الدرس أو الوحدة"
              className="glass-input flex-1 min-w-0 rounded-xl px-2.5 py-1.5 text-[11px] font-bold"
            >
              <option value="all">جميع وحدات العلوم الإسلامية ({dynamicIslamicUnits.length} وحدة/محور)</option>
              {dynamicIslamicUnits.map((unitName, idx) => (
                <option key={unitName} value={unitName}>
                  {idx + 1}. {unitName}
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setFilter('all');
              }}
              className="tactile-press flex-1 text-right rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold truncate"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              عرض جميع البطاقات ({allReels.length}) والتصفية حسب الوحدة...
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playFeedback('tap');
              if (!shuffled) {
                setShuffled(true);
                setShuffleSeed((s) => s + 1);
                showToast('🔀 تم تفعيل العرض العشوائي لبطاقات الريلز!');
              } else {
                setShuffleSeed((s) => s + 1);
                showToast('🔀 تم إعادة خلط البطاقات عشوائياً!');
              }
            }}
            className="tactile-press shrink-0 inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition"
            style={
              shuffled
                ? {
                    background: 'var(--btn-gold-bg)',
                    color: 'var(--btn-gold-text)',
                    borderColor: 'transparent',
                  }
                : {
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }
            }
            title="عرض عشوائي للبطاقات"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>عشوائي</span>
          </button>

          {shuffled && (
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setShuffled(false);
                showToast('تمت العودة للترتيب المنهجي للوحدات');
              }}
              className="tactile-press shrink-0 rounded-xl border px-2 py-1.5 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              مرتّب
            </button>
          )}
        </div>
      </div>

      {/* إشعار عائم */}
      {toast && (
        <div
          className="animate-fade-slide-up fixed top-28 left-1/2 -translate-x-1/2 z-50 rounded-full border px-4 py-1.5 text-xs font-bold shadow-xl whitespace-nowrap"
          style={{
            backgroundColor: 'var(--bg-card-elevated)',
            borderColor: 'var(--border-gold)',
            color: 'var(--accent-gold-text)',
          }}
        >
          {toast}
        </div>
      )}

      {/* حاوية التمرير العمودي السلس (Scroll-Snap) */}
      {visibleReels.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
          <Bookmark className="w-10 h-10 opacity-60" style={{ color: 'var(--accent-gold)' }} />
          <p className="font-display text-sm font-bold">لا توجد بطاقات محفوظة بعد</p>
          <p className="text-xs max-w-xs" style={{ color: 'var(--text-secondary)' }}>
            اضغط على أيقونة الحفظ (🔖) بجانب أي بطاقة ريلز لتجمع ملخصاتك الذهبية هنا.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="tactile-press rounded-xl px-4 py-2 text-xs font-bold"
            style={{ background: 'var(--btn-emerald-bg)', color: 'var(--btn-emerald-text)' }}
          >
            استعراض جميع بطاقات الريلز
          </button>
        </div>
      ) : (
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto"
          style={{
            scrollSnapType: 'y mandatory',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {visibleReels.map((reel, idx) => {
            const isLiked = interactions.likedIds.includes(reel.id);
            const isBookmarked = interactions.bookmarkedIds.includes(reel.id);

            return (
              <section
                key={reel.id}
                className="relative w-full flex flex-col justify-between p-4 pb-6"
                style={{
                  minHeight: '100%',
                  height: '100%',
                  scrollSnapAlign: 'start',
                  scrollSnapStop: 'always',
                }}
              >
                <div
                  className="flex-1 rounded-3xl border p-4 sm:p-5 flex flex-col justify-between relative overflow-hidden"
                  style={{
                    background: 'var(--banner-islamic-bg)',
                    borderColor: 'var(--accent-islamic-border)',
                    boxShadow: 'var(--shadow-card)',
                  }}
                >
                  {/* خلفية زخرفية هادئة */}
                  <div
                    className="pointer-events-none absolute inset-0 opacity-10"
                    style={{
                      backgroundImage: `url('/patterns/islamic-star.svg')`,
                      backgroundSize: '96px 96px',
                    }}
                  />

                  {/* الترويسة داخل البطاقة */}
                  <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold"
                      style={{
                        backgroundColor: 'var(--accent-islamic-soft)',
                        borderColor: 'var(--accent-islamic-border)',
                        color: 'var(--accent-islamic-text)',
                      }}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{reel.category}</span>
                    </span>

                    <span
                      className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border"
                      style={{
                        backgroundColor: 'var(--bg-surface-subtle)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {reel.unitLabel}
                    </span>
                  </div>

                  {/* متن المعلومة + عمود الأزرار الجانبية */}
                  <div className="relative z-10 flex-1 flex items-center gap-3 my-3">
                    <div className="flex-1 space-y-3.5 min-w-0">
                      <h2
                        className="font-display text-lg sm:text-xl font-extrabold leading-snug"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {reel.title}
                      </h2>

                      {reel.highlight && (
                        <div
                          className="rounded-2xl border p-3.5"
                          style={{
                            backgroundColor:
                              reel.highlightKind === 'date' || reel.highlightKind === 'term'
                                ? 'var(--accent-gold-soft)'
                                : 'var(--bg-card)',
                            borderColor: 'var(--border-gold)',
                          }}
                        >
                          <p
                            className={
                              reel.highlightKind === 'quran'
                                ? 'font-quran text-base sm:text-lg font-bold text-center leading-loose'
                                : reel.highlightKind === 'date'
                                  ? 'font-display text-base sm:text-lg font-extrabold text-center'
                                  : 'font-question text-xs sm:text-sm font-bold leading-relaxed'
                            }
                            style={{
                              color:
                                reel.highlightKind === 'date'
                                  ? 'var(--accent-gold-text)'
                                  : 'var(--text-primary)',
                            }}
                          >
                            {reel.highlight}
                          </p>
                        </div>
                      )}

                      <p
                        className="font-question text-xs sm:text-sm leading-relaxed"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {reel.body}
                      </p>

                      <div
                        className="rounded-2xl border p-3 flex items-start gap-2"
                        style={{
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-gold)',
                        }}
                      >
                        <Lightbulb
                          className="w-4 h-4 shrink-0 mt-0.5"
                          style={{ color: 'var(--accent-gold)' }}
                        />
                        <p className="text-[11px] sm:text-xs leading-relaxed">
                          <strong style={{ color: 'var(--accent-gold-text)' }}>
                            نصيحة البكالوريا:{' '}
                          </strong>
                          <span style={{ color: 'var(--text-secondary)' }}>{reel.bacTip}</span>
                        </p>
                      </div>
                    </div>

                    {/* أزرار التفاعل الجانبية (استماع صوتي / أعجبني / حفظ / مشاركة) */}
                    <div className="shrink-0 flex flex-col items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleAudio(reel)}
                        className="tactile-press flex flex-col items-center gap-1"
                        aria-label={speakingReelId === reel.id ? 'إيقاف القراءة الصوتية' : 'استماع للبطاقة'}
                      >
                        <span
                          className="w-11 h-11 rounded-2xl border flex items-center justify-center shadow-sm"
                          style={
                            speakingReelId === reel.id
                              ? {
                                  background: 'var(--btn-emerald-bg)',
                                  borderColor: 'var(--accent-islamic-border)',
                                  color: 'var(--btn-emerald-text)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-card)',
                                  borderColor: 'var(--border-gold)',
                                  color: 'var(--accent-gold-text)',
                                }
                          }
                        >
                          {speakingReelId === reel.id ? (
                            <span
                              className="inline-flex items-end gap-[3px] h-4"
                              aria-hidden="true"
                            >
                              <span className="sound-wave-bar" style={{ animationDelay: '0s' }} />
                              <span className="sound-wave-bar" style={{ animationDelay: '0.16s' }} />
                              <span className="sound-wave-bar" style={{ animationDelay: '0.32s' }} />
                              <span className="sound-wave-bar" style={{ animationDelay: '0.12s' }} />
                            </span>
                          ) : (
                            <Volume2 className="w-5 h-5" />
                          )}
                        </span>
                        <span
                          className="text-[10px] font-bold"
                          style={{
                            color:
                              speakingReelId === reel.id
                                ? 'var(--accent-islamic-text)'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {speakingReelId === reel.id ? 'إيقاف' : 'استماع'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleLike(reel.id)}
                        className="tactile-press flex flex-col items-center gap-1"
                        aria-label="أعجبني"
                      >
                        <span
                          className="w-11 h-11 rounded-2xl border flex items-center justify-center shadow-sm"
                          style={
                            isLiked
                              ? {
                                  backgroundColor: 'var(--error-bg)',
                                  borderColor: 'var(--error-border)',
                                  color: '#EF4444',
                                }
                              : {
                                  backgroundColor: 'var(--bg-card)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }
                          }
                        >
                          <Heart className="w-5 h-5" fill={isLiked ? 'currentColor' : 'none'} />
                        </span>
                        <span className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                          أعجبني
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(reel.id)}
                        className="tactile-press flex flex-col items-center gap-1"
                        aria-label="حفظ للمراجعة"
                      >
                        <span
                          className="w-11 h-11 rounded-2xl border flex items-center justify-center shadow-sm"
                          style={
                            isBookmarked
                              ? {
                                  backgroundColor: 'var(--accent-gold-soft)',
                                  borderColor: 'var(--border-gold)',
                                  color: 'var(--accent-gold-text)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-card)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }
                          }
                        >
                          <Bookmark
                            className="w-5 h-5"
                            fill={isBookmarked ? 'currentColor' : 'none'}
                          />
                        </span>
                        <span className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                          حفظ
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShare(reel)}
                        className="tactile-press flex flex-col items-center gap-1"
                        aria-label="مشاركة عبر تيليغرام"
                      >
                        <span
                          className="w-11 h-11 rounded-2xl border flex items-center justify-center shadow-sm"
                          style={{
                            backgroundColor: 'var(--bg-card)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--accent-islamic-text)',
                          }}
                        >
                          <Share2 className="w-5 h-5" />
                        </span>
                        <span className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                          مشاركة
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* التذييل الرسمي + تلميح التمرير */}
                  <div
                    className="relative z-10 pt-2.5 border-t flex items-center justify-between gap-2 text-[11px]"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span
                      className="inline-flex items-center gap-1 font-bold"
                      style={{ color: 'var(--accent-gold-text)' }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>منصة العلوم الإسلامية للتعليم الثانوي — إشراف الأستاذ شارف زكرياء</span>
                    </span>

                    {idx < visibleReels.length - 1 && (
                      <button
                        type="button"
                        onClick={scrollToNext}
                        className="tactile-press inline-flex items-center gap-1 font-bold"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span>التالي</span>
                        <ChevronDown className="w-4 h-4 animate-bounce" />
                      </button>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
