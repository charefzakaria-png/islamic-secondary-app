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

const FALLBACK_UPDATE_MESSAGE =
  'تحديث جديد متوفر لمنصة العلوم الإسلامية! أعد تحميل التطبيق الآن للاستمتاع بأغلفة الكتب الإسلامية الملونة، خلفيات المساجد الجديدة للتحديات، وسرعة التصفح الفائقة.';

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

    void fetchAppConfig().then((cfg) => {
      if (active) setConfig(cfg);
    });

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
  const showApkButton = isApk || APP_EDITION === 'v2_islamic';
  const apkUrl =
    (config.apkDownloadUrl || '').trim() || DEFAULT_APP_CONFIG.apkDownloadUrl;
  const displayNotes = (config.updateNotes || '').trim() || FALLBACK_UPDATE_MESSAGE;

  const openApkDownload = () => {
    playFeedback('success');
    const tgOpenLink = (
      window as unknown as {
        Telegram?: { WebApp?: { openLink?: (url: string) => void } };
      }
    ).Telegram?.WebApp?.openLink;
    if (typeof tgOpenLink === 'function') {
      tgOpenLink(apkUrl);
      return;
    }
    window.open(apkUrl, '_blank', 'noopener,noreferrer');
  };

  const handleWebRefresh = () => {
    playFeedback('success');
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
      role="status"
      aria-live="polite"
      className="animate-fade-slide-up rounded-2xl border-2 p-3.5 space-y-2.5 shadow-lg"
      style={{
        backgroundColor: 'var(--bg-card-elevated)',
        borderColor: 'var(--accent-gold)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div
            className="font-display text-xs sm:text-sm font-extrabold flex items-center gap-1.5"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              تحديث جديد متوفر لمنصة العلوم الإسلامية (v{targetVersion})!
            </span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {displayNotes}
          </p>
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

      <div className="flex flex-wrap items-center gap-2">
        {showApkButton ? (
          <>
            <button
              type="button"
              onClick={openApkDownload}
              className="tactile-press flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs font-extrabold shadow-sm"
              style={{
                background: 'var(--btn-gold-bg)',
                color: 'var(--btn-gold-text)',
              }}
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>تحميل وتثبيت التحديث الجديد (APK) 📥</span>
            </button>
            {!isApk && (
              <button
                type="button"
                onClick={handleWebRefresh}
                className="tactile-press inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-3 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-gold)',
                  color: 'var(--accent-gold-text)',
                }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>تحديث الويب</span>
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={handleWebRefresh}
            className="tactile-press w-full inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold"
            style={{
              background: 'var(--btn-gold-bg)',
              color: 'var(--btn-gold-text)',
            }}
          >
            <RefreshCw className="w-4 h-4" />
            <span>تحديث المنصة الآن</span>
          </button>
        )}
      </div>
    </div>
  );
};
