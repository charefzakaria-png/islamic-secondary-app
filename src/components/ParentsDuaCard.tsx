import React, { useState } from 'react';
import { Heart } from 'lucide-react';
import { useTheme } from '../app/ThemeContext';

const AMEEN_STORAGE_KEY = 'islamic_secondary_ameen_v1';

interface AmeenState {
  count: number;
  saidToday: boolean;
}

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function loadAmeenState(): AmeenState {
  try {
    const raw = localStorage.getItem(AMEEN_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { count?: number; lastDay?: string };
      return {
        count: Math.max(1, Number(parsed.count || 0)),
        saidToday: parsed.lastDay === getTodayKey(),
      };
    }
  } catch {
    // تجاهل
  }
  return { count: 0, saidToday: false };
}

export const ParentsDuaCard: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { playFeedback } = useTheme();
  const [state, setState] = useState<AmeenState>(() => loadAmeenState());
  const [justPressed, setJustPressed] = useState(false);

  const handleAmeen = () => {
    playFeedback('success');
    setJustPressed(true);
    window.setTimeout(() => setJustPressed(false), 1800);

    setState((prev) => {
      const nextCount = prev.count + 1;
      try {
        localStorage.setItem(
          AMEEN_STORAGE_KEY,
          JSON.stringify({ count: nextCount, lastDay: getTodayKey() }),
        );
      } catch {
        // تجاهل
      }
      return { count: nextCount, saidToday: true };
    });
  };

  if (compact) {
    return (
      <div
        className="rounded-2xl border px-3 py-2.5 text-center space-y-1.5"
        style={{
          backgroundColor: 'var(--accent-gold-soft)',
          borderColor: 'var(--border-gold)',
        }}
      >
        <p
          className="font-quran text-xs sm:text-sm leading-relaxed font-semibold"
          style={{ color: 'var(--text-primary)' }}
        >
          صدقة جارية — لا تنسوا والديّ من صالح دعائكم: اللهم ارزقهما الصحة والعافية وطول العمر في طاعتك، واغفر لهما وارحمهما واجعل الفردوس الأعلى مثواهما.
        </p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleAmeen}
            className={`tactile-press inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
              justPressed ? 'animate-success-glow' : ''
            }`}
            style={{
              background: state.saidToday ? 'var(--btn-emerald-bg)' : 'var(--bg-card)',
              color: state.saidToday ? 'var(--btn-emerald-text)' : 'var(--accent-gold-text)',
              borderColor: state.saidToday ? 'var(--accent-islamic-border)' : 'var(--border-gold)',
            }}
          >
            <span>آمين 🤲</span>
            {state.count > 0 && <span className="opacity-90">({state.count})</span>}
          </button>
          {justPressed && (
            <span className="text-[10px] font-bold" style={{ color: 'var(--success-badge)' }}>
              جزاك الله خيراً 🤍
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-4 space-y-3"
      style={{
        background: 'var(--bg-card-elevated)',
        borderColor: 'var(--border-gold)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--border-gold)',
            color: 'var(--accent-gold-text)',
          }}
        >
          <Heart className="w-3 h-3" fill="currentColor" />
          <span>صدقة جارية • دعاء للوالدين</span>
        </span>
        {state.count > 0 && (
          <span
            className="text-[11px] font-bold"
            style={{ color: 'var(--accent-islamic-text)' }}
          >
            🤲 {state.count} دعوة
          </span>
        )}
      </div>

      <p
        className="font-quran text-sm sm:text-base leading-loose text-center font-semibold"
        style={{ color: 'var(--text-primary)' }}
      >
        «لا تنسوا والديّ من صالح دعائكم: اللهم ارزقهما الصحة والعافية وطول العمر في طاعتك، واغفر لهما وارحمهما واجعل الفردوس الأعلى مثواهما»
      </p>

      <div className="flex items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={handleAmeen}
          className={`tactile-press inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition shadow-sm ${
            justPressed ? 'animate-success-glow' : ''
          }`}
          style={{
            background: state.saidToday ? 'var(--btn-emerald-bg)' : 'var(--btn-gold-bg)',
            color: state.saidToday ? 'var(--btn-emerald-text)' : 'var(--btn-gold-text)',
            borderColor: 'transparent',
          }}
        >
          <span>آمين 🤲</span>
        </button>
        {justPressed && (
          <span
            className="animate-fade-slide-up text-xs font-bold"
            style={{ color: 'var(--success-badge)' }}
          >
            تقبّل الله منك وجزاك خيراً 🤍
          </span>
        )}
      </div>
    </div>
  );
};
