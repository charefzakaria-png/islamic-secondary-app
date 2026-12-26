import React, { useCallback, useEffect, useState } from 'react';
import { Palette, Volume2, VolumeX } from 'lucide-react';
import { THEME_OPTIONS, useTheme } from '../app/ThemeContext';
import type { SubjectId } from '../types';

export interface RippleItem {
  id: number;
  x: number;
  y: number;
  size: number;
}

export function useRipple() {
  const [ripples, setRipples] = useState<RippleItem[]>([]);

  const spawnRipple = useCallback(
    (e: React.MouseEvent<HTMLElement> | React.PointerEvent<HTMLElement>) => {
      try {
        const rect = e.currentTarget.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height) * 1.65;
        const clientX = 'clientX' in e ? e.clientX : 0;
        const clientY = 'clientY' in e ? e.clientY : 0;
        const x = clientX ? clientX - rect.left : rect.width / 2;
        const y = clientY ? clientY - rect.top : rect.height / 2;
        const id = Date.now() + Math.floor(Math.random() * 1000);

        setRipples((prev) => [...prev.slice(-3), { id, x, y, size }]);
        window.setTimeout(() => {
          setRipples((prev) => prev.filter((item) => item.id !== id));
        }, 550);
      } catch {
        // تجاهل
      }
    },
    [],
  );

  return { ripples, spawnRipple };
}

export const RippleOverlay: React.FC<{ ripples: RippleItem[] }> = ({ ripples }) => (
  <>
    {ripples.map((r) => (
      <span
        key={r.id}
        className="ripple-wave"
        style={{
          left: r.x,
          top: r.y,
          width: r.size,
          height: r.size,
        }}
      />
    ))}
  </>
);

interface ConfettiPiece {
  id: number;
  tx: number;
  ty: number;
  rot: number;
  color: string;
  size: number;
  isStar: boolean;
}

const CONFETTI_COLORS = ['#10B981', '#F59E0B', '#D4AF37', '#38BDF8', '#F472B6', '#34D399'];

export const ConfettiBurst: React.FC<{ burstKey: number; intense?: boolean }> = ({
  burstKey,
  intense = false,
}) => {
  const [pieces, setPieces] = useState<ConfettiPiece[]>([]);

  useEffect(() => {
    if (!burstKey) return;
    const count = intense ? 24 : 14;
    const generated: ConfettiPiece[] = Array.from({ length: count }, (_, idx) => {
      const angle = (Math.PI * 2 * idx) / count + (Math.random() * 0.4 - 0.2);
      const dist = (intense ? 95 : 65) + Math.random() * 45;
      return {
        id: burstKey * 100 + idx,
        tx: Math.round(Math.cos(angle) * dist),
        ty: Math.round(Math.sin(angle) * dist - 20),
        rot: Math.round(Math.random() * 320 - 160),
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        size: idx % 3 === 0 ? 8 : 6,
        isStar: idx % 4 === 0,
      };
    });
    setPieces(generated);
    const timer = window.setTimeout(() => setPieces([]), 900);
    return () => window.clearTimeout(timer);
  }, [burstKey, intense]);

  if (pieces.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-1/3 z-30 flex items-center justify-center overflow-visible"
    >
      <div className="relative w-1 h-1">
        {pieces.map((p) => (
          <span
            key={p.id}
            className="confetti-particle"
            style={
              {
                width: p.size,
                height: p.isStar ? p.size : p.size * 0.65,
                backgroundColor: p.isStar ? 'transparent' : p.color,
                borderRadius: p.isStar ? '0' : '2px',
                color: p.color,
                fontSize: p.size + 4,
                lineHeight: 1,
                '--tx': `${p.tx}px`,
                '--ty': `${p.ty}px`,
                '--rot': `${p.rot}deg`,
              } as React.CSSProperties
            }
          >
            {p.isStar ? '✦' : ''}
          </span>
        ))}
      </div>
    </div>
  );
};

export const AmbientBackground: React.FC<{ subject: SubjectId }> = ({ subject }) => {
  const isHg = subject === 'history_geo';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div
        className="ambient-blob-a absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl transition-colors duration-700"
        style={{
          background: isHg ? 'var(--blob-hg-1)' : 'var(--blob-islamic-1)',
        }}
      />
      <div
        className="ambient-blob-b absolute -bottom-24 -left-24 w-80 h-80 rounded-full blur-3xl transition-colors duration-700"
        style={{
          background: isHg ? 'var(--blob-hg-2)' : 'var(--blob-islamic-2)',
        }}
      />
    </div>
  );
};

export const ThemeControlsBar: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { theme, setTheme, soundEnabled, toggleSound } = useTheme();

  return (
    <div className="flex items-center justify-between gap-2">
      <div
        className="inline-flex items-center gap-1 rounded-xl p-1 border"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: 'var(--border-subtle)',
        }}
        role="group"
        aria-label="مبدّل الثيمات"
      >
        {!compact && (
          <Palette
            className="w-3.5 h-3.5 mx-1 shrink-0"
            style={{ color: 'var(--accent-gold)' }}
          />
        )}
        {THEME_OPTIONS.map((opt) => {
          const active = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              aria-pressed={active}
              className="tactile-press inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold transition-all"
              style={
                active
                  ? {
                      backgroundColor: 'var(--bg-card-elevated)',
                      color: 'var(--text-primary)',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.14)',
                      border: `1px solid ${opt.previewAccent}`,
                    }
                  : {
                      color: 'var(--text-secondary)',
                      border: '1px solid transparent',
                    }
              }
            >
              <span
                className="w-2.5 h-2.5 rounded-full border shrink-0"
                style={{
                  backgroundColor: opt.previewBg,
                  borderColor: opt.previewAccent,
                  boxShadow: `inset 0 0 0 1.5px ${opt.previewAccent}`,
                }}
              />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={toggleSound}
        title={soundEnabled ? 'كتم أصوات النقر' : 'تفعيل أصوات النقر'}
        aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
        className="tactile-press inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 border text-[11px] font-bold"
        style={{
          backgroundColor: 'var(--bg-surface-subtle)',
          borderColor: soundEnabled ? 'var(--accent-islamic-border)' : 'var(--border-subtle)',
          color: soundEnabled ? 'var(--accent-islamic-text)' : 'var(--text-secondary)',
        }}
      >
        {soundEnabled ? (
          <Volume2 className="w-3.5 h-3.5" />
        ) : (
          <VolumeX className="w-3.5 h-3.5" />
        )}
        {!compact && <span>{soundEnabled ? 'الصوت' : 'صامت'}</span>}
      </button>
    </div>
  );
};
