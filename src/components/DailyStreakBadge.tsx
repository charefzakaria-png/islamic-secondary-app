import React, { useEffect, useState } from 'react';
import { CheckCircle2, Flame, PlayCircle, Sparkles, X } from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import {
  DAILY_QUESTIONS_GOAL,
  DAILY_REELS_GOAL,
  getDailyStreakState,
  subscribeDailyStreak,
} from '../services/dailyStreak';

interface DailyStreakBadgeProps {
  onOpenReels?: () => void;
}

export const DailyStreakBadge: React.FC<DailyStreakBadgeProps> = ({ onOpenReels }) => {
  const { playFeedback } = useTheme();
  const [streak, setStreak] = useState(() => getDailyStreakState());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    return subscribeDailyStreak(() => {
      setStreak(getDailyStreakState());
    });
  }, []);

  const reelsPct = Math.min(100, Math.round((streak.todayReelsViewed / DAILY_REELS_GOAL) * 100));
  const questionsPct = Math.min(
    100,
    Math.round((streak.todayQuestionsAnswered / DAILY_QUESTIONS_GOAL) * 100),
  );
  const overallPct = Math.max(reelsPct, questionsPct);

  const daysLabel =
    streak.currentStreak === 1
      ? 'يوم'
      : streak.currentStreak === 2
        ? 'يومان'
        : streak.currentStreak >= 3 && streak.currentStreak <= 10
          ? `${streak.currentStreak} أيام`
          : `${streak.currentStreak} يوماً`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          playFeedback('tap');
          setOpen((v) => !v);
        }}
        title="السلسلة اليومية والهدف اليومي"
        className="tactile-press inline-flex items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-extrabold transition"
        style={
          streak.todayGoalCompleted
            ? {
                backgroundColor: 'rgba(245, 158, 11, 0.18)',
                borderColor: 'var(--accent-gold)',
                color: 'var(--accent-gold-text)',
              }
            : {
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }
        }
      >
        <Flame
          className="w-3.5 h-3.5 shrink-0"
          style={{
            color: streak.todayGoalCompleted || streak.currentStreak > 0 ? '#F97316' : 'var(--text-secondary)',
          }}
        />
        <span>{streak.currentStreak > 0 ? daysLabel : `${overallPct}%`}</span>
      </button>

      {open && (
        <div
          className="animate-fade-slide-up absolute left-0 top-11 z-50 w-72 rounded-2xl border p-3.5 shadow-2xl space-y-3"
          style={{
            backgroundColor: 'var(--bg-card-elevated)',
            borderColor: 'var(--border-gold)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-display text-xs font-extrabold">
              <Flame className="w-4 h-4 text-orange-500" />
              <span>السلسلة اليومية: {daysLabel}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg opacity-70 hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {streak.todayGoalCompleted ? (
            <div
              className="rounded-xl border px-3 py-2 text-[11px] font-bold flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--success-bg)',
                borderColor: 'var(--success-border)',
                color: 'var(--success-badge)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>أحسنت! أتممت هدفك اليومي وحافظت على سلسلتك 🔥</span>
            </div>
          ) : (
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              أتمم أحد الهدفين اليوم لتعزيز سلسلتك المتتالية: تصفّح{' '}
              <strong>{DAILY_REELS_GOAL} ريلز</strong> أو أجب عن{' '}
              <strong>{DAILY_QUESTIONS_GOAL} أسئلة</strong>.
            </p>
          )}

          <div className="space-y-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>ريلز المراجعة اليوم</span>
                <strong style={{ color: 'var(--accent-gold-text)' }}>
                  {Math.min(streak.todayReelsViewed, DAILY_REELS_GOAL)}/{DAILY_REELS_GOAL}
                </strong>
              </div>
              <div
                className="h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${reelsPct}%`,
                    background: 'linear-gradient(270deg, #F97316, var(--accent-gold))',
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span style={{ color: 'var(--text-secondary)' }}>الأسئلة المجابة اليوم</span>
                <strong style={{ color: 'var(--accent-islamic-text)' }}>
                  {Math.min(streak.todayQuestionsAnswered, DAILY_QUESTIONS_GOAL)}/{DAILY_QUESTIONS_GOAL}
                </strong>
              </div>
              <div
                className="h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${questionsPct}%`,
                    background: 'linear-gradient(270deg, var(--accent-islamic), var(--accent-gold))',
                  }}
                />
              </div>
            </div>
          </div>

          <div
            className="pt-2 border-t flex items-center justify-between text-[10px]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" style={{ color: 'var(--accent-gold)' }} />
              أطول سلسلة: {streak.bestStreak}
            </span>
            {onOpenReels && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenReels();
                }}
                className="inline-flex items-center gap-1 font-bold hover:underline"
                style={{ color: 'var(--accent-islamic-text)' }}
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>افتح الريلز</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
