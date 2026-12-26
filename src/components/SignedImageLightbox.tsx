import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import {
  PLATFORM_SIGNATURE_TEXT,
  downloadSignedImage,
} from '../utils/signedImageDownload';

export interface SignedLightboxPage {
  src: string;
  label?: string;
  downloadName?: string;
}

export interface SignedImageLightboxProps {
  open: boolean;
  src?: string;
  title: string;
  downloadName?: string;
  pages?: SignedLightboxPage[];
  initialIndex?: number;
  onClose: () => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.35;

export const SignedImageLightbox: React.FC<SignedImageLightboxProps> = ({
  open,
  src,
  title,
  downloadName,
  pages,
  initialIndex = 0,
  onClose,
}) => {
  const { theme, playFeedback } = useTheme();
  const [pageIdx, setPageIdx] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(
    null,
  );
  const activePointerIdRef = useRef<number | null>(null);

  const normalizedPages = useMemo<SignedLightboxPage[]>(() => {
    if (pages && pages.length > 0) return pages;
    if (src) return [{ src, label: title, downloadName: downloadName || title }];
    return [];
  }, [pages, src, title, downloadName]);

  const safeIdx = Math.min(Math.max(0, pageIdx), Math.max(0, normalizedPages.length - 1));
  const currentPage = normalizedPages[safeIdx] || null;
  const totalPages = normalizedPages.length;

  const resetTransform = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setDragging(false);
    dragStartRef.current = null;
    activePointerIdRef.current = null;
  }, []);

  useEffect(() => {
    if (!open) return;
    setPageIdx(Math.min(Math.max(0, initialIndex), Math.max(0, normalizedPages.length - 1)));
    resetTransform();
    setDownloadError(null);
  }, [open, initialIndex, normalizedPages.length, resetTransform]);

  const goPrev = useCallback(() => {
    if (safeIdx <= 0) return;
    playFeedback('tap');
    setPageIdx((i) => Math.max(0, i - 1));
    resetTransform();
    setDownloadError(null);
  }, [safeIdx, playFeedback, resetTransform]);

  const goNext = useCallback(() => {
    if (safeIdx >= totalPages - 1) return;
    playFeedback('tap');
    setPageIdx((i) => Math.min(totalPages - 1, i + 1));
    resetTransform();
    setDownloadError(null);
  }, [safeIdx, totalPages, playFeedback, resetTransform]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // In RTL, ArrowLeft advances to next page, ArrowRight returns to previous page
      if (e.key === 'ArrowLeft') goNext();
      if (e.key === 'ArrowRight') goPrev();
      if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
      }
      if (e.key === '-') {
        setZoom((z) => {
          const next = Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2)));
          if (next <= 1) setPan({ x: 0, y: 0 });
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, goNext, goPrev]);

  if (!open || !currentPage) return null;

  const handleZoomIn = () => {
    playFeedback('tap');
    setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
  };

  const handleZoomOut = () => {
    playFeedback('tap');
    setZoom((z) => {
      const next = Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2)));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleDoubleClickImage = () => {
    playFeedback('tap');
    if (zoom > 1.05) {
      resetTransform();
    } else {
      setZoom(1.8);
      setPan({ x: 0, y: 0 });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1.02) return;
    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current || activePointerIdRef.current !== e.pointerId) {
      return;
    }
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already released.
      }
      activePointerIdRef.current = null;
    }
    setDragging(false);
    dragStartRef.current = null;
  };

  const activeDownloadName =
    currentPage.downloadName ||
    (totalPages > 1 ? `${downloadName || title}_صفحة_${safeIdx + 1}` : downloadName || title);

  const handleDownload = async () => {
    if (downloading) return;
    playFeedback('tap');
    setDownloading(true);
    setDownloadError(null);
    try {
      await downloadSignedImage(currentPage.src, activeDownloadName);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'تعذّر تجهيز الصورة للتحميل.',
      );
    } finally {
      setDownloading(false);
    }
  };

  const signatureBarStyle: React.CSSProperties =
    theme === 'warm'
      ? {
          background: 'linear-gradient(90deg, #1C1917 0%, #292524 50%, #1C1917 100%)',
          borderTop: '2px solid #B45309',
          color: '#FAF9F6',
        }
      : theme === 'modern'
        ? {
            background: 'linear-gradient(90deg, #0F172A 0%, #1E293B 50%, #1E1B4B 100%)',
            borderTop: '2px solid #4F46E5',
            color: '#F8FAFC',
          }
        : {
            background: 'linear-gradient(90deg, #0B1120 0%, #162235 50%, #0F172A 100%)',
            borderTop: '2px solid #D4AF37',
            color: '#F8FAFC',
          };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-2 sm:p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.90)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-4xl max-h-[94dvh] flex flex-col rounded-2xl overflow-hidden border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-gold)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* الشريط العلوي للتحكم: العنوان + التكبير + التحميل الموقّع + الإغلاق */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="min-w-0 flex-1">
            <div
              className="font-display text-xs sm:text-sm font-bold truncate"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              {currentPage.label || title}
            </div>
            {totalPages > 1 && (
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                صفحة {safeIdx + 1} من {totalPages} • اسحب لتحريك الورقة عند التكبير
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* أدوات التكبير والتصغير */}
            <div
              className="inline-flex items-center rounded-lg border overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= MIN_ZOOM}
                aria-label="تصغير"
                className="p-1.5 disabled:opacity-40 transition"
                style={{ color: 'var(--text-primary)' }}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  playFeedback('tap');
                  resetTransform();
                }}
                title="إعادة الحجم الافتراضي"
                className="px-1.5 py-1 text-[11px] font-bold border-x inline-flex items-center gap-0.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>{Math.round(zoom * 100)}%</span>
                {zoom !== 1 && <RotateCcw className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= MAX_ZOOM}
                aria-label="تكبير"
                className="p-1.5 disabled:opacity-40 transition"
                style={{ color: 'var(--text-primary)' }}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* زر التحميل بصيغة JPEG مع شريط التوقيع عبر HTML5 Canvas */}
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="tactile-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-60"
              style={{
                background: 'var(--btn-emerald-bg)',
                color: 'var(--btn-emerald-text)',
              }}
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{downloading ? 'جاري التجهيز...' : 'تحميل'}</span>
            </button>

            {/* إغلاق */}
            <button
              type="button"
              onClick={() => {
                playFeedback('tap');
                onClose();
              }}
              aria-label="إغلاق العارض"
              className="tactile-press inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold border"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">إغلاق</span>
            </button>
          </div>
        </div>

        {/* مساحة عرض الصورة الأصلية الكاملة مع التكبير والسحب (Zoom & Pan) دون أي قصّ */}
        <div
          className="flex-1 min-h-0 overflow-auto bg-white p-2 sm:p-3 flex items-start justify-center"
          style={{
            touchAction: zoom > 1.02 ? 'none' : 'pan-y pinch-zoom',
            cursor: zoom > 1.02 ? (dragging ? 'grabbing' : 'grab') : 'zoom-in',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <img
            src={currentPage.src}
            alt={currentPage.label || title}
            draggable={false}
            onDoubleClick={handleDoubleClickImage}
            className="max-w-full h-auto block select-none origin-top transition-transform duration-150 ease-out"
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            }}
          />
        </div>

        {/* شريط التنقل بين صفحات نفس الموضوع (السابق / التالي) */}
        {totalPages > 1 && (
          <div
            className="flex items-center justify-between gap-2 px-3 py-2 border-t shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={goPrev}
              disabled={safeIdx === 0}
              className="tactile-press inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold disabled:opacity-40 transition"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-gold)',
                color: 'var(--text-primary)',
              }}
            >
              <ChevronRight className="w-4 h-4" />
              <span>الصفحة السابقة</span>
            </button>

            <span
              className="font-display text-xs font-extrabold"
              style={{ color: 'var(--accent-gold-text)' }}
            >
              {safeIdx + 1} / {totalPages}
            </span>

            <button
              type="button"
              onClick={goNext}
              disabled={safeIdx >= totalPages - 1}
              className="tactile-press inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold disabled:opacity-40 transition"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-gold)',
                color: 'var(--text-primary)',
              }}
            >
              <span>الصفحة التالية</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}

        {downloadError && (
          <div
            className="px-3 py-1.5 text-center text-[11px] font-bold shrink-0"
            style={{
              backgroundColor: 'var(--error-bg)',
              color: 'var(--error-text)',
            }}
          >
            {downloadError}
          </div>
        )}

        {/* شريط التوقيع المستقل أسفل الصورة تماماً (لا يغطي نص الموضوع) */}
        <div
          dir="rtl"
          className="font-display shrink-0 px-3 py-2.5 text-center text-xs sm:text-sm font-bold tracking-wide select-none"
          style={signatureBarStyle}
        >
          {PLATFORM_SIGNATURE_TEXT}
        </div>
      </div>
    </div>
  );
};
