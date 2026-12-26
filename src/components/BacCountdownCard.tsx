import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Sparkles } from 'lucide-react';
import {
  fetchAppConfig,
  getCachedAppConfig,
  subscribeAppConfigUpdates,
} from '../services/appConfigAndEncouragement';
import type { AppConfigRecord } from '../types';

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  isPast: boolean;
}

export function computeBacCountdown(targetIso: string, nowMs = Date.now()): CountdownParts {
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, isPast: false };
  }
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, isPast: true };
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  return { days, hours, minutes, isPast: false };
}

export const BacCountdownCard: React.FC = () => {
  const [config, setConfig] = useState<AppConfigRecord>(() => getCachedAppConfig());
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    void fetchAppConfig().then((cfg) => {
      if (active) setConfig(cfg);
    });
    const unsub = subscribeAppConfigUpdates((cfg) => {
      if (active) setConfig(cfg);
    });
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => {
      active = false;
      unsub();
      window.clearInterval(timer);
    };
  }, []);

  const parts = useMemo(
    () => computeBacCountdown(config.bacExamDate, nowMs),
    [config.bacExamDate, nowMs],
  );

  const formattedTargetDate = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ar-DZ', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(config.bacExamDate));
    } catch {
      return 'جوان 2027';
    }
  }, [config.bacExamDate]);

  return (
    <div
      className="rounded-2xl border p-3.5 sm:p-4 space-y-2.5 relative overflow-hidden"
      style={{
        background: 'var(--banner-islamic-bg)',
        borderColor: 'var(--border-gold)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--border-gold)',
              color: 'var(--accent-gold-text)',
            }}
          >
            <CalendarClock className="w-4 h-4" />
          </div>
          <div>
            <div
              className="font-display text-xs sm:text-sm font-extrabold leading-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {config.bacExamLabel}
            </div>
            <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
              الموعد المرتقب: {formattedTargetDate}
            </div>
          </div>
        </div>

        <span
          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold"
          style={{
            backgroundColor: 'var(--accent-islamic-soft)',
            borderColor: 'var(--accent-islamic-border)',
            color: 'var(--accent-islamic-text)',
          }}
        >
          <Sparkles className="w-3 h-3" />
          <span>العدّ التنازلي</span>
        </span>
      </div>

      {parts.isPast ? (
        <div
          className="rounded-xl border py-2.5 px-3 text-center text-xs font-extrabold"
          style={{
            backgroundColor: 'var(--success-bg)',
            borderColor: 'var(--success-border)',
            color: 'var(--success-badge)',
          }}
        >
          بالتوفيق والسداد لجميع مترشحي شهادة البكالوريا! 🎓
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {[
            { value: parts.days, label: 'يوماً' },
            { value: parts.hours, label: 'ساعة' },
            { value: parts.minutes, label: 'دقيقة' },
          ].map((box) => (
            <div
              key={box.label}
              className="rounded-xl border py-2 px-1 text-center"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="font-display text-lg sm:text-xl font-extrabold leading-none"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                {box.value}
              </div>
              <div
                className="text-[10px] font-bold mt-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                {box.label}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
