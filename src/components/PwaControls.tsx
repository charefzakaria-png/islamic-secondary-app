import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Share, Smartphone, X } from 'lucide-react';
import { useTheme } from '../app/ThemeContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaControls: React.FC = () => {
  const { playFeedback } = useTheme();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissedInstall, setDismissedInstall] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const winCap = window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    };
    const isNativeApk = Boolean(winCap.Capacitor?.isNativePlatform?.());

    const standalone =
      isNativeApk ||
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = navigator.userAgent || '';
    setIsIos(!isNativeApk && /iPad|iPhone|iPod/.test(ua) && !standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      if (!isNativeApk) {
        setInstallPrompt(e as BeforeInstallPromptEvent);
      }
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    // تسجيل Service Worker بوضع prompt في الويب/PWA فقط (تطبيق APK يضم جميع الملفات مدمجة مسبقاً)
    if (!isNativeApk && 'serviceWorker' in navigator && import.meta.env.PROD) {
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });

      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          if (reg.waiting) setWaitingWorker(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(installing);
              }
            });
          });
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    playFeedback('tap');
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        playFeedback('success');
        setInstallPrompt(null);
      }
      return;
    }
    if (isIos) {
      setShowIosGuide(true);
    }
  };

  const handleApplyUpdate = () => {
    if (!waitingWorker) return;
    playFeedback('success');
    setUpdating(true);
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  const showInstallBanner = !isStandalone && !dismissedInstall && (Boolean(installPrompt) || isIos);

  return (
    <>
      {/* إشعار التحديث التلقائي داخل التطبيق */}
      {waitingWorker && (
        <div
          className="animate-fade-slide-up fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[94vw] max-w-md rounded-2xl border-2 p-3.5 shadow-2xl space-y-2.5"
          style={{
            backgroundColor: 'var(--bg-card-elevated)',
            borderColor: 'var(--accent-gold)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-extrabold leading-relaxed">
              يتوفر تحديث جديد لمنصة العلوم الإسلامية (دروس وميزات جديدة) — اضغط للتحديث الآن
            </p>
            <button
              type="button"
              onClick={() => setWaitingWorker(null)}
              className="p-1 opacity-70 hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={updating}
            onClick={handleApplyUpdate}
            className="tactile-press w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold"
            style={{
              background: 'var(--btn-gold-bg)',
              color: 'var(--btn-gold-text)',
            }}
          >
            <RefreshCw className={`w-4 h-4 ${updating ? 'animate-spin' : ''}`} />
            <span>{updating ? 'جاري التحديث...' : 'تحديث الآن'}</span>
          </button>
        </div>
      )}

      {/* زر تثبيت التطبيق على الهاتف (أندرويد + دليل آيفون iOS) */}
      {showInstallBanner && (
        <div
          className="rounded-2xl border p-3 flex items-center justify-between gap-2.5"
          style={{
            backgroundColor: 'var(--accent-islamic-soft)',
            borderColor: 'var(--accent-islamic-border)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--accent-islamic-border)',
                color: 'var(--accent-islamic-text)',
              }}
            >
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-xs font-extrabold truncate">
                ثبّت التطبيق للعمل بدون إنترنت
              </div>
              <div className="text-[10px] truncate" style={{ color: 'var(--text-secondary)' }}>
                تصفّح الدروس والريلز والاختبارات في أي وقت أوفلاين
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="tactile-press inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-extrabold"
              style={{
                background: 'var(--btn-emerald-bg)',
                color: 'var(--btn-emerald-text)',
              }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>تثبيت</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissedInstall(true)}
              className="p-1 opacity-70 hover:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="إغلاق"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* دليل تثبيت آيفون iOS المصغّر */}
      {showIosGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="animate-fade-slide-up w-full max-w-sm rounded-2xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--bg-card-elevated)',
              borderColor: 'var(--border-gold)',
              color: 'var(--text-primary)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-extrabold">
                تثبيت التطبيق على الآيفون (iOS)
              </h4>
              <button type="button" onClick={() => setShowIosGuide(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="text-xs space-y-2 list-decimal pr-4 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              <li>
                اضغط على زر المشاركة <Share className="inline w-3.5 h-3.5 mx-0.5" /> أسفل متصفح Safari.
              </li>
              <li>
                مرّر للأسفل واختر <strong>«إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</strong>.
              </li>
              <li>
                اضغط <strong>«إضافة»</strong> ليظهر تطبيق «العلوم الإسلامية» كأيقونة مستقلة تعمل أوفلاين.
              </li>
            </ol>
          </div>
        </div>
      )}
    </>
  );
};
