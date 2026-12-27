import type { AppEdition, SourcePlatform } from '../types';

export const APP_EDITION: AppEdition = 'v2_islamic';
export const APP_VERSION = '1.2.1';

export function detectSourcePlatform(): SourcePlatform {
  if (typeof window === 'undefined') return 'web';

  try {
    const win = window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
      Telegram?: { WebApp?: { initData?: string; initDataUnsafe?: { user?: unknown } } };
    };

    // 1. تطبيق أندرويد المدمج (Capacitor APK)
    if (
      win.Capacitor?.isNativePlatform?.() ||
      window.location?.protocol === 'capacitor:' ||
      /IslamicSecondaryAPK/i.test(navigator.userAgent || '')
    ) {
      return 'android_apk';
    }

    // 2. تطبيق تيليغرام المصغّر (Telegram Mini App)
    if (
      Boolean(win.Telegram?.WebApp?.initData) ||
      Boolean(win.Telegram?.WebApp?.initDataUnsafe?.user)
    ) {
      return 'telegram';
    }

    // 3. تطبيق ويب تقدّمي مثبّت (PWA Standalone)
    const isStandalone =
      Boolean(window.matchMedia?.('(display-mode: standalone)')?.matches) ||
      Boolean((window.navigator as unknown as { standalone?: boolean })?.standalone);
    if (isStandalone) {
      return 'pwa';
    }
  } catch {
    // Fallback آمن إلى متصفح الويب
  }

  return 'web';
}

export function formatSourcePlatformLabel(platform?: SourcePlatform | string): string {
  switch (platform) {
    case 'telegram':
      return 'تيليغرام';
    case 'android_apk':
      return 'تطبيق أندرويد';
    case 'pwa':
      return 'تطبيق ويب (PWA)';
    default:
      return 'متصفح الويب';
  }
}

export function formatEditionLabel(edition?: AppEdition | string): string {
  if (edition === 'v2_islamic') return 'النسخة 2 (العلوم الإسلامية)';
  return 'النسخة 1 (الشاملة)';
}

export function isNewerVersion(remoteVersion: string, currentVersion: string): boolean {
  const parse = (v: string) =>
    String(v || '0.0.0')
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const r = parse(remoteVersion);
  const c = parse(currentVersion);
  const len = Math.max(r.length, c.length, 3);
  for (let i = 0; i < len; i += 1) {
    const rv = r[i] ?? 0;
    const cv = c[i] ?? 0;
    if (rv > cv) return true;
    if (rv < cv) return false;
  }
  return false;
}
