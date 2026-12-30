import React, { useEffect, useState } from 'react';
import { ExternalLink, Maximize2, Play, RefreshCw, Tv, WifiOff, X } from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeWatchUrl,
  openExternalYouTubeUrl,
} from '../utils/youtubeLinks';

export { buildYouTubeEmbedUrl, buildYouTubeWatchUrl, openExternalYouTubeUrl };

export interface LessonYouTubeCardProps {
  youtubeId: string;
  youtubeUrl?: string;
  youtubeTitle: string;
  youtubeChannel: string;
  badgeLabel?: string;
  compact?: boolean;
}

export const LessonYouTubeCard: React.FC<LessonYouTubeCardProps> = ({
  youtubeId,
  youtubeUrl,
  youtubeTitle,
  youtubeChannel,
  badgeLabel = 'شرح الدرس بالفيديو',
  compact = false,
}) => {
  const { playFeedback } = useTheme();
  const [thumbFailed, setThumbFailed] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );

  // إعادة ضبط المشغّل عند الانتقال إلى درس آخر
  useEffect(() => {
    setIsPlaying(false);
    setThumbFailed(false);
  }, [youtubeId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setIsPlaying(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!youtubeId || !/^[A-Za-z0-9_-]{11}$/.test(youtubeId)) {
    return null;
  }

  const watchUrl = buildYouTubeWatchUrl(youtubeId, youtubeUrl);
  const embedUrl = buildYouTubeEmbedUrl(youtubeId, true);
  const thumbUrl = `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;

  const handlePlayInline = () => {
    playFeedback('tap');
    const onlineNow = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
    setIsOnline(onlineNow);
    if (!onlineNow) return;
    setIsPlaying(true);
  };

  const handleOpenExternal = () => {
    playFeedback('tap');
    openExternalYouTubeUrl(watchUrl);
  };

  return (
    <div
      className="glass-card overflow-hidden rounded-2xl border transition-all"
      style={{
        borderColor: 'var(--border-gold)',
      }}
    >
      <div className={compact && !isPlaying ? 'flex flex-col sm:flex-row' : 'flex flex-col'}>
        {/* إطار الفيديو: حالة الأوفلاين أو مشغّل يوتيوب المدمج أو الصورة المصغّرة */}
        {!isOnline ? (
          <div
            className="w-full aspect-video max-h-[240px] flex flex-col items-center justify-center text-center p-5 gap-2.5"
            style={{
              background:
                'linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #064E3B 100%)',
              color: '#F8FAFC',
            }}
          >
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-amber-500/20 border border-amber-300/40 text-amber-300">
              <WifiOff className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-sm">
              <h5 className="font-display text-xs sm:text-sm font-extrabold text-white">
                فيديو الشرح يتطلب اتصالاً بالإنترنت
              </h5>
              <p className="text-[11px] leading-relaxed text-slate-200">
                أنت تتصفح الآن بدون إنترنت — بينما متن الدرس، المخطط التفاعلي، الملخص السريع، وبطاقات الاستذكار تعمل بالكامل أوفلاين ✓
              </p>
            </div>
            <button
              type="button"
              onClick={handlePlayInline}
              className="tactile-press inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/40 bg-emerald-600/30 px-3 py-1.5 text-[11px] font-bold text-emerald-100"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة التحقق من الاتصال</span>
            </button>
          </div>
        ) : isPlaying ? (
          <div className="relative w-full aspect-video bg-black">
            <iframe
              src={embedUrl}
              title={youtubeTitle}
              className="w-full h-full border-0 block"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                setIsPlaying(false);
              }}
              aria-label="إغلاق مشغّل الفيديو"
              className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold backdrop-blur-md border border-white/25 bg-black/70 text-white hover:bg-black/90"
            >
              <X className="w-3.5 h-3.5" />
              <span>إغلاق</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handlePlayInline}
            aria-label={`تشغيل فيديو داخل المنصة: ${youtubeTitle}`}
            className={`group relative block overflow-hidden text-right focus:outline-none ${
              compact
                ? 'sm:w-52 shrink-0 aspect-video sm:aspect-auto sm:min-h-[132px]'
                : 'w-full aspect-video max-h-[240px]'
            }`}
            style={{
              background:
                'linear-gradient(135deg, #1E1B4B 0%, #450A0A 52%, #0F172A 100%)',
            }}
          >
            {!thumbFailed ? (
              <img
                src={thumbUrl}
                alt={youtubeTitle}
                loading="lazy"
                decoding="async"
                onError={() => setThumbFailed(true)}
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-white/85 p-4">
                <Tv className="w-8 h-8 text-red-400" />
                <span className="text-[11px] font-bold">شرح مرئي مدمج داخل المنصة</span>
              </div>
            )}

            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(2,6,23,0.48) 0%, rgba(2,6,23,0.16) 45%, rgba(2,6,23,0.72) 100%)',
              }}
            />

            <span
              className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] sm:text-[11px] font-extrabold backdrop-blur-md border"
              style={{
                backgroundColor: 'rgba(220, 38, 38, 0.92)',
                borderColor: 'rgba(254, 202, 202, 0.45)',
                color: '#FFFFFF',
              }}
            >
              <Play className="w-3 h-3 fill-current" />
              <span>{badgeLabel}</span>
            </span>

            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div
                className="w-16 h-11 rounded-2xl flex items-center justify-center shadow-2xl transition-transform duration-300 group-hover:scale-110"
                style={{
                  backgroundColor: '#FF0000',
                  boxShadow: '0 10px 28px rgba(220, 38, 38, 0.58)',
                }}
              >
                <Play className="w-7 h-7 text-white fill-white mr-[-2px]" />
              </div>
            </div>

            <span
              className="absolute bottom-2 left-2.5 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md backdrop-blur-md"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.82)',
                color: '#F8FAFC',
              }}
            >
              <Maximize2 className="w-3 h-3" />
              <span>مشغّل مدمج + ملء الشاشة</span>
            </span>
          </button>
        )}

        {/* تفاصيل الفيديو + زر التشغيل المدمج + خيار ثانوي صغير للفتح الخارجي */}
        <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
          <div className="space-y-1">
            <div
              className="flex items-center gap-1.5 text-[11px] font-bold"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              <Tv className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">القناة: {youtubeChannel}</span>
            </div>

            <h4
              className="font-display text-xs sm:text-sm font-extrabold leading-snug line-clamp-2"
              style={{ color: 'var(--text-primary)' }}
            >
              {youtubeTitle}
            </h4>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!isPlaying && (
              <button
                type="button"
                onClick={handlePlayInline}
                disabled={!isOnline}
                className="tactile-press flex-1 min-w-[180px] py-2.5 px-3.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition shadow-md disabled:opacity-55"
                style={{
                  background: 'linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)',
                  color: '#FFFFFF',
                }}
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>
                  {isOnline ? 'شغّل الشرح هنا مباشرة (مع ملء الشاشة)' : 'يتطلب اتصالاً بالإنترنت'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenExternal}
              className="tactile-press inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-bold transition"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              title="فتح الفيديو في تطبيق يوتيوب الخارجي"
            >
              <span>فتح في يوتيوب</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
