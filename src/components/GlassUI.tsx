import React from 'react';
import { BookOpen, Sparkles, AlertCircle, CheckCircle2, Compass } from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import { RippleOverlay, useRipple } from './MicroInteractions';

interface GlassCardProps {
  children?: React.ReactNode;
  className?: string;
  goldBorder?: boolean;
  navyAccent?: boolean;
  onClick?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  goldBorder = false,
  navyAccent = false,
  onClick,
}) => {
  const { playFeedback } = useTheme();
  const { ripples, spawnRipple } = useRipple();

  const borderStyle = goldBorder
    ? navyAccent
      ? 'var(--border-hg)'
      : 'var(--border-gold)'
    : 'var(--border-subtle)';

  return (
    <div
      onClick={(e) => {
        if (!onClick) return;
        spawnRipple(e);
        playFeedback('tap');
        onClick();
      }}
      style={{
        background: goldBorder ? 'var(--bg-card-elevated)' : 'var(--bg-card)',
        backdropFilter: 'blur(var(--card-blur))',
        WebkitBackdropFilter: 'blur(var(--card-blur))',
        border: `1px solid ${borderStyle}`,
        boxShadow: 'var(--shadow-card)',
        color: 'var(--text-primary)',
      }}
      className={`relative overflow-hidden rounded-2xl transition-all duration-200 ${
        onClick ? 'tactile-press cursor-pointer' : ''
      } ${className}`}
    >
      {onClick && <RippleOverlay ripples={ripples} />}
      {children}
    </div>
  );
};

export const LoadingSkeletonList: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div className="space-y-3 animate-pulse" aria-busy="true" aria-label="جاري التحميل">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="rounded-2xl border p-4 space-y-2.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div
            className="h-3.5 w-24 rounded-full"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          />
          <div
            className="h-3.5 w-16 rounded-full"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          />
        </div>
        <div
          className="h-4 w-3/4 rounded-lg"
          style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
        />
        <div
          className="h-3 w-full rounded-lg"
          style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
        />
      </div>
    ))}
  </div>
);

interface IslamicArchBannerProps {
  title: string;
  subtitle?: string;
  badge?: string;
  theme?: 'emerald' | 'navy_amber';
  children?: React.ReactNode;
}

export const IslamicArchBanner: React.FC<IslamicArchBannerProps> = ({
  title,
  subtitle,
  badge,
  theme = 'emerald',
  children,
}) => {
  const isNavyAmber = theme === 'navy_amber';

  return (
    <div
      className="relative overflow-hidden rounded-t-[2.2rem] rounded-b-2xl p-5 transition-colors duration-300"
      style={{
        background: isNavyAmber ? 'var(--banner-hg-bg)' : 'var(--banner-islamic-bg)',
        border: `1px solid ${isNavyAmber ? 'var(--border-hg)' : 'var(--border-gold)'}`,
        boxShadow: 'var(--shadow-card)',
        color: 'var(--banner-text)',
      }}
    >
      {!isNavyAmber ? (
        <div
          className="pointer-events-none absolute inset-0 opacity-10"
          style={{
            backgroundImage: `url('/patterns/islamic-star.svg')`,
            backgroundSize: '96px 96px',
          }}
        />
      ) : (
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(245,158,11,0.22) 0%, transparent 48%), radial-gradient(circle at 80% 80%, rgba(79,70,229,0.14) 0%, transparent 45%)',
          }}
        />
      )}

      <div
        className="pointer-events-none absolute inset-x-3 top-2 bottom-2 rounded-t-[1.8rem] rounded-b-xl border opacity-45"
        style={{
          borderColor: isNavyAmber ? 'var(--accent-hg-border)' : 'var(--border-gold)',
        }}
      />

      <div className="relative z-10 text-center">
        {badge && (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold mb-2.5"
            style={{
              backgroundColor: isNavyAmber ? 'var(--accent-hg-soft)' : 'var(--accent-gold-soft)',
              borderColor: isNavyAmber ? 'var(--accent-hg-border)' : 'var(--border-gold)',
              color: isNavyAmber ? 'var(--accent-hg-text)' : 'var(--accent-gold-text)',
            }}
          >
            {isNavyAmber ? (
              <Compass className="w-3.5 h-3.5" style={{ color: 'var(--accent-hg)' }} />
            ) : (
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
            )}
            {badge}
          </span>
        )}
        <h2
          className="font-display text-xl sm:text-2xl font-bold leading-snug"
          style={{ color: 'var(--banner-text)' }}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className="mt-1.5 text-xs sm:text-sm leading-relaxed"
            style={{ color: 'var(--banner-subtext)' }}
          >
            {subtitle}
          </p>
        )}
        {children && <div className="mt-4">{children}</div>}
      </div>
    </div>
  );
};

interface PrimaryButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'emerald' | 'gold' | 'amber' | 'outline' | 'danger';
  fullWidth?: boolean;
}

export const ActionButton: React.FC<PrimaryButtonProps> = ({
  children,
  variant = 'emerald',
  fullWidth = false,
  className = '',
  disabled,
  onClick,
  ...rest
}) => {
  const { playFeedback } = useTheme();
  const { ripples, spawnRipple } = useRipple();

  const variantStyle: Record<string, React.CSSProperties> = {
    emerald: {
      background: 'var(--btn-emerald-bg)',
      color: 'var(--btn-emerald-text)',
      borderColor: 'var(--accent-islamic-border)',
    },
    gold: {
      background: 'var(--btn-gold-bg)',
      color: 'var(--btn-gold-text)',
      borderColor: 'var(--border-gold)',
    },
    amber: {
      background: 'var(--btn-amber-bg)',
      color: 'var(--btn-amber-text)',
      borderColor: 'var(--accent-hg-border)',
    },
    outline: {
      background: 'var(--btn-outline-bg)',
      color: 'var(--btn-outline-text)',
      borderColor: 'var(--border-gold)',
    },
    danger: {
      background: 'var(--error-bg)',
      color: 'var(--error-text)',
      borderColor: 'var(--error-border)',
    },
  };

  return (
    <button
      disabled={disabled}
      onClick={(e) => {
        if (!disabled) {
          spawnRipple(e);
          playFeedback('tap');
        }
        onClick?.(e);
      }}
      style={variantStyle[variant]}
      className={`tactile-press relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold shadow-sm disabled:opacity-50 disabled:pointer-events-none ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
      {...rest}
    >
      <RippleOverlay ripples={ripples} />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
};

export const ScoreRing: React.FC<{ score20: number; size?: number }> = ({
  score20,
  size = 128,
}) => {
  const pct = Math.min(100, Math.max(0, (score20 / 20) * 100));
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  const strokeColor =
    score20 >= 15
      ? 'var(--accent-gold)'
      : score20 >= 10
        ? 'var(--accent-islamic)'
        : '#F43F5E';

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="var(--border-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={strokeColor}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className="font-display text-2xl font-extrabold"
          style={{ color: 'var(--text-primary)' }}
        >
          {score20}
        </span>
        <span
          className="text-[11px] font-bold"
          style={{ color: 'var(--accent-gold-text)' }}
        >
          من 20
        </span>
      </div>
    </div>
  );
};

export const StatusAlert: React.FC<{
  type: 'error' | 'success' | 'info';
  message: string;
  onClose?: () => void;
}> = ({ type, message, onClose }) => {
  const styleMap: Record<'error' | 'success' | 'info', React.CSSProperties> = {
    error: {
      backgroundColor: 'var(--error-bg)',
      borderColor: 'var(--error-border)',
      color: 'var(--error-text)',
    },
    success: {
      backgroundColor: 'var(--success-bg)',
      borderColor: 'var(--success-border)',
      color: 'var(--success-text)',
    },
    info: {
      backgroundColor: 'var(--info-bg)',
      borderColor: 'var(--info-border)',
      color: 'var(--info-text)',
    },
  };

  return (
    <div
      style={styleMap[type]}
      className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium"
    >
      <div className="flex items-center gap-2">
        {type === 'error' ? (
          <AlertCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--error-badge)' }} />
        ) : type === 'success' ? (
          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--success-badge)' }} />
        ) : (
          <BookOpen className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
        )}
        <span>{message}</span>
      </div>
      {onClose && (
        <button onClick={onClose} className="text-xs opacity-75 hover:opacity-100 px-1">
          ✕
        </button>
      )}
    </div>
  );
};
