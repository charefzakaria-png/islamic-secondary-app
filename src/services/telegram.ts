import WebApp from '@twa-dev/sdk';
import type { SubjectId } from '../types';

export type ThemeId = 'royal' | 'warm' | 'modern';

const THEME_TELEGRAM_COLORS: Record<ThemeId, { header: `#${string}`; bg: `#${string}` }> = {
  royal: { header: '#0B1120', bg: '#0B1120' },
  warm: { header: '#FAF9F6', bg: '#FAF9F6' },
  modern: { header: '#F1F5F9', bg: '#F1F5F9' },
};

export interface TelegramUserContext {
  isTelegram: boolean;
  initData: string;
  telegramId: string;
  suggestedName: string;
  username?: string;
}

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // تجاهل تقييد التخزين في بعض متصفحات WebView
  }
}

export function isInsideTelegramWebView(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    const win = window as unknown as {
      Telegram?: { WebApp?: { initData?: string; platform?: string } };
      TelegramWebviewProxy?: unknown;
    };
    return Boolean(
      WebApp?.initData ||
        win.Telegram?.WebApp?.initData ||
        (WebApp?.platform && WebApp.platform !== 'unknown') ||
        win.TelegramWebviewProxy,
    );
  } catch {
    return false;
  }
}

function getNativeTelegramWebApp(): typeof WebApp | null {
  try {
    if (typeof window === 'undefined') return null;
    const win = window as unknown as { Telegram?: { WebApp?: typeof WebApp } };
    return win.Telegram?.WebApp || WebApp || null;
  } catch {
    return WebApp || null;
  }
}

function applyTelegramColors(headerHex: `#${string}`, bgHex: `#${string}`): void {
  const wa = getNativeTelegramWebApp();
  if (!wa) return;

  try {
    if (typeof wa.setHeaderColor === 'function') {
      const canUseHex =
        typeof wa.isVersionAtLeast === 'function' ? wa.isVersionAtLeast('6.9') : true;
      wa.setHeaderColor(canUseHex ? headerHex : 'bg_color');
    }
  } catch {
    // غير مدعوم في الإصدارات القديمة
  }

  try {
    if (typeof wa.setBackgroundColor === 'function') {
      wa.setBackgroundColor(bgHex);
    }
  } catch {
    // غير مدعوم في الإصدارات القديمة
  }
}

export function initTelegramApp(): void {
  try {
    const wa = getNativeTelegramWebApp();
    if (!wa) return;

    if (isInsideTelegramWebView()) {
      try {
        wa.ready();
      } catch {
        // تجاهل
      }
      try {
        wa.expand();
      } catch {
        // تجاهل
      }
      const savedTheme = (safeStorageGet('bac_theme_id') as ThemeId | null) || 'royal';
      const palette = THEME_TELEGRAM_COLORS[savedTheme] || THEME_TELEGRAM_COLORS.royal;
      applyTelegramColors(palette.header, palette.bg);
    }
  } catch {
    // تشغيل آمن في المتصفح خارج بيئة تيليغرام
  }
}

export function syncTelegramThemeColors(
  theme: ThemeId,
  _subject?: SubjectId | 'hub',
): void {
  if (!isInsideTelegramWebView()) return;
  const palette = THEME_TELEGRAM_COLORS[theme] || THEME_TELEGRAM_COLORS.royal;
  applyTelegramColors(palette.header, palette.bg);
}

export function setTelegramThemeForSubject(subject: SubjectId | 'hub'): void {
  const savedTheme = (safeStorageGet('bac_theme_id') as ThemeId | null) || 'royal';
  syncTelegramThemeColors(savedTheme, subject);
}

export function getTelegramContext(): TelegramUserContext {
  try {
    const wa = getNativeTelegramWebApp();
    const rawInitData = wa?.initData || '';
    const user = wa?.initDataUnsafe?.user;

    if (rawInitData && user?.id) {
      const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
      return {
        isTelegram: true,
        initData: rawInitData,
        telegramId: String(user.id),
        suggestedName: fullName,
        username: user.username,
      };
    }
  } catch {
    // تجاهل في حال عدم توفر كائن تيليغرام
  }

  let localId = safeStorageGet('bac_islamiya_dev_tg_id');
  if (!localId) {
    localId = 'DEV-' + Math.floor(100000 + Math.random() * 900000);
    safeStorageSet('bac_islamiya_dev_tg_id', localId);
  }

  return {
    isTelegram: false,
    initData: '',
    telegramId: localId,
    suggestedName: '',
  };
}

export function triggerHaptic(type: 'light' | 'medium' | 'success' | 'error' = 'light'): void {
  try {
    const wa = getNativeTelegramWebApp();
    if (!wa?.HapticFeedback) return;
    if (type === 'success' || type === 'error') {
      wa.HapticFeedback.notificationOccurred(type);
    } else {
      wa.HapticFeedback.impactOccurred(type);
    }
  } catch {
    // غير مدعوم في المتصفح
  }
}
