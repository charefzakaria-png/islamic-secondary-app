import React from 'react';
import { BookOpen, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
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
  backgroundImage?: string;
  imagePosition?: 'center' | 'top' | 'bottom';
  children?: React.ReactNode;
}

export const IslamicArchBanner: React.FC<IslamicArchBannerProps> = ({
  title,
  subtitle,
  badge,
  theme = 'emerald',
  backgroundImage,
  imagePosition = 'center',
  children,
}) => {
  const isNavyAmber = theme === 'navy_amber';
  const resolvedImage = backgroundImage || '/images/portals/welcome-hero.webp';

  const objectPosClass =
    imagePosition === 'top'
      ? 'object-top'
      : imagePosition === 'bottom'
        ? 'object-bottom'
        : 'object-center';

  return (
    <div
      className="relative overflow-hidden rounded-t-[2.2rem] rounded-b-2xl p-5 transition-colors duration-300"
      style={{
        backgroundColor: isNavyAmber ? '#0F172A' : '#062E24',
        border: `1px solid ${isNavyAmber ? 'var(--border-hg)' : 'var(--border-gold)'}`,
        boxShadow: 'var(--shadow-card)',
        color: '#FFFFFF',
      }}
    >
      <img
        src={resolvedImage}
        alt=""
        aria-hidden="true"
        loading="eager"
        decoding="async"
        className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${objectPosClass}`}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isNavyAmber
            ? 'linear-gradient(180deg, rgba(15, 23, 42, 0.78) 0%, rgba(120, 53, 15, 0.62) 52%, rgba(2, 6, 23, 0.90) 100%)'
            : 'linear-gradient(180deg, rgba(2, 28, 22, 0.76) 0%, rgba(6, 78, 59, 0.64) 52%, rgba(2, 6, 23, 0.88) 100%)',
        }}
      />

      <div
        className="pointer-events-none absolute inset-x-3 top-2 bottom-2 rounded-t-[1.8rem] rounded-b-xl border opacity-55"
        style={{
          borderColor: 'rgba(251, 191, 36, 0.42)',
        }}
      />

      <div className="relative z-10 text-center">
        {badge && (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold mb-2.5 backdrop-blur-md"
            style={{
              backgroundColor: 'rgba(6, 78, 59, 0.72)',
              borderColor: 'rgba(52, 211, 153, 0.5)',
              color: '#D1FAE5',
            }}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            {badge}
          </span>
        )}
        <h2
          className="font-display text-xl sm:text-2xl font-extrabold leading-snug text-white"
          style={{ textShadow: '0 2px 10px rgba(0, 0, 0, 0.6)' }}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className="mt-1.5 text-xs sm:text-sm leading-relaxed"
            style={{
              color: 'rgba(241, 245, 249, 0.94)',
              textShadow: '0 1px 6px rgba(0, 0, 0, 0.55)',
            }}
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
