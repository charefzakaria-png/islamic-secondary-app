import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Sparkles, X } from 'lucide-react';
import { useTheme } from '../app/ThemeContext';
import {
  DEFAULT_APP_CONFIG,
  fetchAppConfig,
  subscribeAppConfigUpdates,
} from '../services/appConfigAndEncouragement';
import {
  APP_EDITION,
  APP_VERSION,
  detectSourcePlatform,
  isNewerVersion,
} from '../services/appPlatform';
import type { AppConfigRecord } from '../types';

export const RemoteUpdateBanner: React.FC = () => {
  const { playFeedback } = useTheme();
  const [config, setConfig] = useState<AppConfigRecord | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string>('');

  useEffect(() => {
    let active = true;
    const refreshRemoteConfig = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      void fetchAppConfig().then((cfg) => {
        if (active) setConfig(cfg);
      });
    };

    // فحص فوري عند فتح التطبيق
    void fetchAppConfig().then((cfg) => {
      if (active) setConfig(cfg);
    });

    // إعادة الفحص تلقائياً فور عودة الإنترنت أو العودة للتطبيق (مهم لوضع الأوفلاين في APK وPWA)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshRemoteConfig();
    };
    window.addEventListener('online', refreshRemoteConfig);
    document.addEventListener('visibilitychange', onVisibility);

    const unsub = subscribeAppConfigUpdates((cfg) => {
      if (active) setConfig(cfg);
    });

    return () => {
      active = false;
      window.removeEventListener('online', refreshRemoteConfig);
      document.removeEventListener('visibilitychange', onVisibility);
      unsub();
    };
  }, []);

  if (!config) return null;

  const targetVersion =
    APP_EDITION === 'v2_islamic' ? config.latestVersion : config.v1LatestVersion;

  if (!isNewerVersion(targetVersion, APP_VERSION) || dismissedVersion === targetVersion) {
    return null;
  }

  const platform = detectSourcePlatform();
  const isApk = platform === 'android_apk';
  const apkUrl =
    (config.apkDownloadUrl || '').trim() || DEFAULT_APP_CONFIG.apkDownloadUrl;

  const handleUpdateClick = () => {
    playFeedback('success');
    if (isApk) {
      window.open(apkUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    // للويب/PWA: تفعيل أي Service Worker منتظر أو إعادة تحميل فورية مع مسح الكاش
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          regs.forEach((reg) => {
            if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            void reg.update();
          });
        })
        .finally(() => {
          window.location.reload();
        });
    } else {
      window.location.reload();
    }
  };

  return (
    <div
      className="animate-fade-slide-up rounded-2xl border-2 p-3.5 space-y-2 shadow-lg"
      style={{
        backgroundColor: 'var(--bg-card-elevated)',
        borderColor: 'var(--accent-gold)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div
            className="font-display text-xs sm:text-sm font-extrabold flex items-center gap-1.5"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              يتوفر تحديث جديد لتطبيق العلوم الإسلامية (v{targetVersion})
            </span>
          </div>
          {config.updateNotes && (
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {config.updateNotes}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setDismissedVersion(targetVersion)}
          className="p-1 opacity-70 hover:opacity-100"
          style={{ color: 'var(--text-secondary)' }}
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <button
        type="button"
        onClick={handleUpdateClick}
        className="tactile-press w-full inline-flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-extrabold"
        style={{
          background: 'var(--btn-gold-bg)',
          color: 'var(--btn-gold-text)',
        }}
      >
        {isApk ? <Download className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
        <span>{isApk ? 'تحميل أحدث نسخة APK الآن' : 'تحديث التطبيق الآن'}</span>
      </button>
    </div>
  );
};
