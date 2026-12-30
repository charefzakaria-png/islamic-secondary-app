import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import { RippleOverlay, useRipple } from './MicroInteractions';

export type PortalAccent = 'emerald' | 'amber' | 'gold' | 'indigo' | 'crimson';

const ACCENT_GRADIENTS: Record<
  PortalAccent,
  {
    fallback: string;
    scrim: string;
    border: string;
    badgeBg: string;
    badgeBorder: string;
    badgeText: string;
    iconBg: string;
    footerText: string;
  }
> = {
  emerald: {
    fallback: 'linear-gradient(135deg, #064E3B 0%, #0B1120 100%)',
    scrim:
      'linear-gradient(180deg, rgba(6, 20, 22, 0.24) 0%, rgba(6, 26, 24, 0.56) 46%, rgba(4, 15, 18, 0.92) 100%)',
    border: 'rgba(16, 185, 129, 0.42)',
    badgeBg: 'rgba(6, 78, 59, 0.72)',
    badgeBorder: 'rgba(52, 211, 153, 0.45)',
    badgeText: '#D1FAE5',
    iconBg: 'rgba(6, 78, 59, 0.75)',
    footerText: '#6EE7B7',
  },
  amber: {
    fallback: 'linear-gradient(135deg, #78350F 0%, #0B1120 100%)',
    scrim:
      'linear-gradient(180deg, rgba(15, 18, 30, 0.22) 0%, rgba(30, 20, 14, 0.56) 48%, rgba(11, 17, 32, 0.93) 100%)',
    border: 'rgba(245, 158, 11, 0.45)',
    badgeBg: 'rgba(120, 53, 15, 0.74)',
    badgeBorder: 'rgba(251, 191, 36, 0.48)',
    badgeText: '#FEF3C7',
    iconBg: 'rgba(120, 53, 15, 0.75)',
    footerText: '#FCD34D',
  },
  gold: {
    fallback: 'linear-gradient(135deg, #1E293B 0%, #0B1120 100%)',
    scrim:
      'linear-gradient(180deg, rgba(11, 17, 32, 0.22) 0%, rgba(15, 23, 42, 0.58) 48%, rgba(9, 13, 25, 0.93) 100%)',
    border: 'rgba(212, 175, 55, 0.46)',
    badgeBg: 'rgba(15, 23, 42, 0.74)',
    badgeBorder: 'rgba(212, 175, 55, 0.5)',
    badgeText: '#FDE68A',
    iconBg: 'rgba(15, 23, 42, 0.76)',
    footerText: '#FDE68A',
  },
  indigo: {
    fallback: 'linear-gradient(135deg, #1E1B4B 0%, #0B1120 100%)',
    scrim:
      'linear-gradient(180deg, rgba(15, 23, 42, 0.24) 0%, rgba(23, 28, 58, 0.58) 48%, rgba(9, 13, 28, 0.93) 100%)',
    border: 'rgba(99, 102, 241, 0.45)',
    badgeBg: 'rgba(30, 27, 75, 0.76)',
    badgeBorder: 'rgba(129, 140, 248, 0.48)',
    badgeText: '#E0E7FF',
    iconBg: 'rgba(30, 27, 75, 0.78)',
    footerText: '#A5B4FC',
  },
  crimson: {
    fallback: 'linear-gradient(135deg, #7F1D1D 0%, #0B1120 100%)',
    scrim:
      'linear-gradient(180deg, rgba(20, 12, 18, 0.24) 0%, rgba(45, 16, 22, 0.58) 48%, rgba(11, 14, 24, 0.93) 100%)',
    border: 'rgba(248, 113, 113, 0.45)',
    badgeBg: 'rgba(127, 29, 29, 0.74)',
    badgeBorder: 'rgba(252, 165, 165, 0.45)',
    badgeText: '#FEE2E2',
    iconBg: 'rgba(127, 29, 29, 0.76)',
    footerText: '#FCA5A5',
  },
};

export interface VisualPortalCardProps {
  imageSrc: string;
  imageAlt: string;
  imagePosition?: 'top' | 'center' | 'bottom';
  priority?: boolean;
  accent?: PortalAccent;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  secondaryBadge?: React.ReactNode;
  title: string;
  subtitle?: string;
  description?: string;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  minHeightClass?: string;
  compact?: boolean;
  onClick?: () => void;
  onPrefetch?: () => void;
  className?: string;
  children?: React.ReactNode;
}

const VisualPortalCardInner: React.FC<VisualPortalCardProps> = ({
  imageSrc,
  imageAlt,
  imagePosition = 'center',
  priority = false,
  accent = 'emerald',
  icon,
  badge,
  secondaryBadge,
  title,
  subtitle,
  description,
  footerLeft,
  footerRight,
  minHeightClass,
  compact = false,
  onClick,
  onPrefetch,
  className = '',
  children,
}) => {
  const { playFeedback } = useTheme();
  const { ripples, spawnRipple } = useRipple();
  const palette = ACCENT_GRADIENTS[accent];
  const prefetchedRef = React.useRef(false);

  const triggerPrefetch = () => {
    if (!onPrefetch || prefetchedRef.current) return;
    prefetchedRef.current = true;
    onPrefetch();
  };

  const objectPosClass =
    imagePosition === 'top'
      ? 'object-top'
      : imagePosition === 'bottom'
        ? 'object-bottom'
        : 'object-center';

  const heightCls = minHeightClass || (compact ? 'min-h-[146px]' : 'min-h-[196px]');

  const handleClick = (e: React.MouseEvent<HTMLElement>) => {
    spawnRipple(e);
    playFeedback('tap');
    onClick?.();
  };

  const innerContent = (
    <>
      {/* الخلفية المصورة المحلية WebP مع حركة تكبير ناعمة */}
      <img
        src={imageSrc}
        alt={imageAlt}
        width={800}
        height={480}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        {...(priority ? { fetchPriority: 'high' as const } : {})}
        className={`pointer-events-none absolute inset-0 w-full h-full object-cover ${objectPosClass} transition-transform duration-500 ease-out group-hover:scale-105`}
        onError={(e) => {
          const img = e.currentTarget as HTMLImageElement;
          if (!img.dataset.retried) {
            img.dataset.retried = '1';
            img.src = `${imageSrc}?r=1`;
          } else {
            img.style.opacity = '0';
          }
        }}
      />

      {/* طبقة التدرّج الذكية لضمان قراءة النص 100% في جميع الثيمات */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: palette.scrim }}
      />

      {/* إطار زجاجي داخلي فخم */}
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl border border-white/15"
      />

      {onClick && <RippleOverlay ripples={ripples} />}

      <div
        className={`relative z-10 flex flex-col justify-between h-full ${
          compact ? 'p-3.5 gap-2.5' : 'p-4 gap-3'
        }`}
      >
        {/* الصف العلوي: الأيقونة والشارات */}
        <div className="flex items-start justify-between gap-2">
          <div
            className={`${
              compact ? 'w-9 h-9 rounded-xl' : 'w-11 h-11 rounded-2xl'
            } border flex items-center justify-center shrink-0 shadow-md`}
            style={{
              backgroundColor: palette.iconBg,
              borderColor: palette.badgeBorder,
              color: palette.badgeText,
            }}
          >
            {icon}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {badge && (
              <span
                className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-extrabold rounded-full border px-2.5 py-0.5 shadow-sm"
                style={{
                  backgroundColor: palette.badgeBg,
                  borderColor: palette.badgeBorder,
                  color: palette.badgeText,
                }}
              >
                {badge}
              </span>
            )}
            {secondaryBadge}
          </div>
        </div>

        {/* المتن: العنوان والوصف بنص أبيض ناصع وظل خفيف */}
        <div className="space-y-1 text-right">
          <h4
            className={`font-display font-extrabold leading-snug text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)] ${
              compact ? 'text-xs sm:text-sm' : 'text-base sm:text-lg'
            }`}
          >
            {title}
          </h4>
          {subtitle && (
            <p
              className="text-[11px] font-bold leading-snug"
              style={{ color: palette.footerText }}
            >
              {subtitle}
            </p>
          )}
          {description && (
            <p
              className={`leading-relaxed text-slate-100/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] ${
                compact ? 'text-[10px] sm:text-[11px] line-clamp-2' : 'text-xs'
              }`}
            >
              {description}
            </p>
          )}
          {children}
        </div>

        {/* الشريط السفلي الاختياري */}
        {(footerLeft || footerRight) && (
          <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-xs">
            <span className="font-bold" style={{ color: palette.footerText }}>
              {footerLeft}
            </span>
            {footerRight ? (
              <span className="inline-flex items-center gap-1 font-extrabold text-white">
                {footerRight}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-bold text-white/90">
                <span>دخول</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        )}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        dir="rtl"
        onClick={handleClick}
        onPointerEnter={triggerPrefetch}
        onTouchStart={triggerPrefetch}
        style={{
          background: palette.fallback,
          borderColor: palette.border,
          boxShadow: 'var(--shadow-card)',
        }}
        className={`tactile-press group relative w-full text-right overflow-hidden rounded-2xl border transition-all duration-300 ${!priority ? 'cv-auto' : ''} ${heightCls} ${className}`}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <section
      dir="rtl"
      style={{
        background: palette.fallback,
        borderColor: palette.border,
        boxShadow: 'var(--shadow-card)',
      }}
      className={`group relative w-full text-right overflow-hidden rounded-2xl border transition-all duration-300 ${!priority ? 'cv-auto' : ''} ${heightCls} ${className}`}
    >
      {innerContent}
    </section>
  );
};

export const VisualPortalCard = React.memo(VisualPortalCardInner);
