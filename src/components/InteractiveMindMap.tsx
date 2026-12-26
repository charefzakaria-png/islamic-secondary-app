import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GitBranch,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import { GlassCard } from './GlassUI';
import { RichIslamicText } from './RichIslamicContent';
import { triggerHaptic } from '../services/telegram';
import type { IslamicMindMapBranch, StudyLevel } from '../types/islamicLibrary';

export interface InteractiveMindMapProps {
  title: string;
  level: StudyLevel;
  branches: IslamicMindMapBranch[];
  compact?: boolean;
}

const BRANCH_PALETTE = [
  { border: '#10B981', badgeBg: 'rgba(16, 185, 129, 0.14)', badgeText: '#059669' },
  { border: '#F59E0B', badgeBg: 'rgba(245, 158, 11, 0.15)', badgeText: '#B45309' },
  { border: '#3B82F6', badgeBg: 'rgba(59, 130, 246, 0.14)', badgeText: '#2563EB' },
  { border: '#8B5CF6', badgeBg: 'rgba(139, 92, 246, 0.14)', badgeText: '#7C3AED' },
  { border: '#EC4899', badgeBg: 'rgba(236, 72, 153, 0.14)', badgeText: '#DB2777' },
  { border: '#14B8A6', badgeBg: 'rgba(20, 184, 166, 0.14)', badgeText: '#0D9488' },
];

const LEVEL_BADGE: Record<StudyLevel, string> = {
  3: 'السنة الثالثة ثانوي • بكالوريا',
  2: 'السنة الثانية ثانوي',
  1: 'السنة الأولى ثانوي',
};

export const InteractiveMindMap: React.FC<InteractiveMindMapProps> = ({
  title,
  level,
  branches,
  compact = false,
}) => {
  const { theme, playFeedback } = useTheme();
  const [expandedMap, setExpandedMap] = useState<Record<number, boolean>>({});
  const [recallMode, setRecallMode] = useState(false);
  const [revealedItems, setRevealedItems] = useState<Record<string, boolean>>({});

  useEffect(() => {
    // Open the first branch by default so students immediately see how branches expand
    const initial: Record<number, boolean> = {};
    branches.forEach((_, idx) => {
      initial[idx] = idx === 0;
    });
    setExpandedMap(initial);
    setRecallMode(false);
    setRevealedItems({});
  }, [title, branches.length]);

  const totalSubItems = useMemo(
    () => branches.reduce((sum, b) => sum + (b.subItems?.length || 0), 0),
    [branches],
  );

  const revealedCount = useMemo(
    () => Object.values(revealedItems).filter(Boolean).length,
    [revealedItems],
  );

  const allExpanded =
    branches.length > 0 && branches.every((_, idx) => Boolean(expandedMap[idx]));

  const toggleAllBranches = () => {
    playFeedback('tap');
    triggerHaptic('light');
    const nextState = !allExpanded;
    const next: Record<number, boolean> = {};
    branches.forEach((_, idx) => {
      next[idx] = nextState;
    });
    setExpandedMap(next);
  };

  const toggleBranch = (idx: number) => {
    playFeedback('tap');
    triggerHaptic('light');
    setExpandedMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleRecallMode = () => {
    playFeedback('tap');
    triggerHaptic('light');
    const nextRecall = !recallMode;
    setRecallMode(nextRecall);
    setRevealedItems({});
    if (nextRecall) {
      // Open all branches automatically in Active Recall so the student can test every card
      const opened: Record<number, boolean> = {};
      branches.forEach((_, idx) => {
        opened[idx] = true;
      });
      setExpandedMap(opened);
    }
  };

  const toggleRevealItem = (key: string) => {
    playFeedback('tap');
    triggerHaptic('light');
    setRevealedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetRecall = () => {
    playFeedback('tap');
    triggerHaptic('light');
    setRevealedItems({});
  };

  if (!branches || branches.length === 0) {
    return (
      <GlassCard className="p-6 text-center text-xs">
        <span style={{ color: 'var(--text-secondary)' }}>
          لا توجد فروع مضافة لهذا المخطط الذهني بعد.
        </span>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-3" dir="rtl">
      {/* العقدة المركزية / العلوية للمخطط الذهني */}
      <GlassCard goldBorder className={compact ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'}>
        <div className="text-center space-y-1.5">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border"
            style={{
              backgroundColor: 'var(--accent-islamic-soft)',
              borderColor: 'var(--accent-islamic-border)',
              color: 'var(--accent-islamic-text)',
            }}
          >
            <GitBranch className="w-3 h-3" />
            <span>{LEVEL_BADGE[level]}</span>
          </span>

          <h4
            className="font-display text-sm sm:text-base font-extrabold leading-snug"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            {title}
          </h4>

          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            {recallMode
              ? 'وضع اختبار الحفظ مُفعّل: حاول استرجاع الإجابة ذهنياً ثم انقر على البطاقة المموّهة لكشفها'
              : 'انقر على أي محور رئيسي لتنبثق منه العناصر الفرعية بسلاسة'}
          </p>
        </div>

        {/* شريط التحكم: اختبر حفظك (Active Recall) + فتح/طي الكل */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={toggleRecallMode}
            className="tactile-press inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold border transition shadow-sm"
            style={
              recallMode
                ? {
                    background: 'var(--btn-gold-bg)',
                    color: 'var(--btn-gold-text)',
                    borderColor: 'var(--border-gold)',
                  }
                : {
                    background: 'var(--btn-emerald-bg)',
                    color: 'var(--btn-emerald-text)',
                    borderColor: 'var(--accent-islamic-border)',
                  }
            }
          >
            <Brain className="w-4 h-4 shrink-0" />
            <span>{recallMode ? 'إنهاء اختبار الحفظ' : 'اختبر حفظك'}</span>
          </button>

          <button
            type="button"
            onClick={toggleAllBranches}
            className="tactile-press inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {allExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{allExpanded ? 'طيّ الكل' : 'فتح الكل'}</span>
          </button>

          {recallMode && revealedCount > 0 && (
            <button
              type="button"
              onClick={resetRecall}
              className="tactile-press inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold transition"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-gold)',
                color: 'var(--accent-gold-text)',
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة الإخفاء</span>
            </button>
          )}
        </div>

        {/* شريط تقدم وضع اختبار الحفظ */}
        {recallMode && totalSubItems > 0 && (
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between text-[11px] font-bold px-0.5">
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--accent-islamic-text)' }}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>تقدّم المراجعة النشطة (Active Recall)</span>
              </span>
              <span style={{ color: 'var(--accent-gold-text)' }}>
                {revealedCount} / {totalSubItems}
              </span>
            </div>
            <div
              className="h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round((revealedCount / totalSubItems) * 100)}%`,
                  background: 'linear-gradient(270deg, var(--accent-islamic), var(--accent-gold))',
                }}
              />
            </div>
          </div>
        )}
      </GlassCard>

      {/* الجذع العمودي الواصل بين العنوان والفروع التفاعلية */}
      <div className="relative pr-3.5 space-y-2.5">
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-4 right-1.5 w-0.5 rounded-full"
          style={{
            background:
              'linear-gradient(180deg, var(--accent-gold), var(--accent-islamic), transparent)',
          }}
        />

        {branches.map((branch, brIdx) => {
          const isOpen = Boolean(expandedMap[brIdx]);
          const palette = BRANCH_PALETTE[brIdx % BRANCH_PALETTE.length];
          const subCount = branch.subItems?.length || 0;

          return (
            <div key={brIdx} className="relative">
              {/* نقطة التفرع على الجذع */}
              <span
                aria-hidden="true"
                className="absolute -right-[13px] top-5 w-3 h-3 rounded-full border-2 shadow-sm"
                style={{
                  backgroundColor: palette.border,
                  borderColor: 'var(--bg-card)',
                }}
              />

              <GlassCard className="p-3 sm:p-3.5 overflow-hidden transition">
                <button
                  type="button"
                  onClick={() => toggleBranch(brIdx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-2 text-right"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-7 h-7 rounded-xl shrink-0 flex items-center justify-center font-display text-xs font-extrabold border"
                      style={{
                        backgroundColor: palette.badgeBg,
                        borderColor: palette.border,
                        color: theme === 'royal' ? '#F8FAFC' : palette.badgeText,
                      }}
                    >
                      {brIdx + 1}
                    </span>
                    <div className="min-w-0">
                      <span
                        className="font-display text-xs sm:text-sm font-extrabold block leading-snug"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {branch.title}
                      </span>
                      <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                        {subCount} {subCount === 1 ? 'عنصر فرعي' : subCount === 2 ? 'عنصران فرعيان' : 'عناصر فرعية'}
                      </span>
                    </div>
                  </div>

                  <span
                    className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center border transition"
                    style={{
                      backgroundColor: 'var(--bg-surface-subtle)',
                      borderColor: isOpen ? palette.border : 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </span>
                </button>

                {/* الفروع والعناصر الفرعية المنبثقة بسلاسة */}
                <div
                  className="grid transition-all duration-300 ease-out"
                  style={{
                    gridTemplateRows: isOpen ? '1fr' : '0fr',
                    opacity: isOpen ? 1 : 0,
                  }}
                >
                  <div className="overflow-hidden">
                    {subCount > 0 && (
                      <ul
                        className="mt-3 pt-2.5 space-y-2 border-t pr-2.5 border-r-2"
                        style={{
                          borderTopColor: 'var(--border-subtle)',
                          borderRightColor: palette.border,
                        }}
                      >
                        {(branch.subItems || []).map((sub, sIdx) => {
                          const itemKey = `${brIdx}-${sIdx}`;
                          const isRevealed = !recallMode || Boolean(revealedItems[itemKey]);

                          if (recallMode) {
                            return (
                              <li key={itemKey}>
                                <button
                                  type="button"
                                  onClick={() => toggleRevealItem(itemKey)}
                                  className="tactile-press w-full text-right rounded-xl border p-2.5 transition flex items-start justify-between gap-2"
                                  style={
                                    isRevealed
                                      ? {
                                          backgroundColor: 'var(--accent-islamic-soft)',
                                          borderColor: 'var(--accent-islamic-border)',
                                        }
                                      : {
                                          backgroundColor: 'var(--bg-surface-subtle)',
                                          borderColor: 'var(--border-gold)',
                                          borderStyle: 'dashed',
                                        }
                                  }
                                >
                                  <div className="flex-1 min-w-0">
                                    {isRevealed ? (
                                      <div className="font-question text-xs sm:text-sm leading-relaxed animate-fade-slide-up">
                                        <RichIslamicText text={sub} />
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-2 py-0.5">
                                        <span
                                          className="font-display text-xs font-extrabold px-2 py-0.5 rounded-md"
                                          style={{
                                            backgroundColor: 'var(--accent-gold-soft)',
                                            color: 'var(--accent-gold-text)',
                                          }}
                                        >
                                          ؟؟؟
                                        </span>
                                        <span
                                          className="text-xs font-semibold"
                                          style={{ color: 'var(--text-secondary)' }}
                                        >
                                          عنصر {sIdx + 1} — انقر لكشف الإجابة والتحقق من حفظك
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                  <span className="shrink-0 mt-0.5">
                                    {isRevealed ? (
                                      <CheckCircle2
                                        className="w-4 h-4"
                                        style={{ color: 'var(--accent-islamic)' }}
                                      />
                                    ) : (
                                      <Eye
                                        className="w-4 h-4"
                                        style={{ color: 'var(--accent-gold)' }}
                                      />
                                    )}
                                  </span>
                                </button>
                              </li>
                            );
                          }

                          return (
                            <li
                              key={itemKey}
                              className="rounded-xl border px-3 py-2 font-question text-xs sm:text-sm leading-relaxed flex items-start gap-2"
                              style={{
                                backgroundColor: 'var(--bg-surface-subtle)',
                                borderColor: 'var(--border-subtle)',
                              }}
                            >
                              <span
                                className="w-2 h-2 rounded-full mt-2 shrink-0"
                                style={{ backgroundColor: palette.border }}
                              />
                              <div className="min-w-0 flex-1">
                                <RichIslamicText text={sub} />
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </GlassCard>
            </div>
          );
        })}
      </div>

      {/* توقيع الأستاذ الحصري أسفل كل مخطط تفاعلي */}
      <div
        className="rounded-xl border px-3 py-2 text-center text-[11px] font-display font-bold flex items-center justify-center gap-1.5"
        style={{
          backgroundColor: 'var(--accent-gold-soft)',
          borderColor: 'var(--border-gold)',
          color: 'var(--accent-gold-text)',
        }}
      >
        {recallMode ? <EyeOff className="w-3.5 h-3.5" /> : <GitBranch className="w-3.5 h-3.5" />}
        <span>إعداد الأستاذ شارف زكرياء • منصة تحدي البكالوريا</span>
      </div>
    </div>
  );
};
