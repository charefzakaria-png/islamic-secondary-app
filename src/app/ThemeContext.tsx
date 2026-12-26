import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  loadSoundEnabled,
  playUiSound,
  saveSoundEnabled,
} from '../services/sound';
import {
  syncTelegramThemeColors,
  triggerHaptic,
  type ThemeId,
} from '../services/telegram';

export type { ThemeId };

const THEME_STORAGE_KEY = 'bac_theme_id';

export const THEME_OPTIONS: Array<{
  id: ThemeId;
  label: string;
  previewBg: string;
  previewAccent: string;
  metaThemeColor: string;
}> = [
  {
    id: 'royal',
    label: 'الملكي',
    previewBg: '#0B1120',
    previewAccent: '#10B981',
    metaThemeColor: '#0B1120',
  },
  {
    id: 'warm',
    label: 'الدافئ',
    previewBg: '#FAF9F6',
    previewAccent: '#0F766E',
    metaThemeColor: '#FAF9F6',
  },
  {
    id: 'modern',
    label: 'العصري',
    previewBg: '#E2E8F0',
    previewAccent: '#4F46E5',
    metaThemeColor: '#F1F5F9',
  },
];

interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  playFeedback: (kind: 'tap' | 'success' | 'error') => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'royal' || saved === 'warm' || saved === 'modern') {
      return saved;
    }
  } catch {
    // تجاهل
  }
  return 'royal';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeId>(() => readInitialTheme());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());

  const applyDomTheme = useCallback((next: ThemeId) => {
    try {
      document.documentElement.setAttribute('data-theme', next);
      const opt = THEME_OPTIONS.find((t) => t.id === next) || THEME_OPTIONS[0];
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', opt.metaThemeColor);
      }
      syncTelegramThemeColors(next);
    } catch {
      // تشغيل آمن
    }
  }, []);

  useEffect(() => {
    applyDomTheme(theme);
  }, [theme, applyDomTheme]);

  const setTheme = useCallback(
    (next: ThemeId) => {
      setThemeState(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // تجاهل
      }
      applyDomTheme(next);
      triggerHaptic('light');
      playUiSound('tap', soundEnabled);
    },
    [applyDomTheme, soundEnabled],
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundEnabled(next);
      triggerHaptic('light');
      if (next) {
        playUiSound('tap', true);
      }
      return next;
    });
  }, []);

  const playFeedback = useCallback(
    (kind: 'tap' | 'success' | 'error') => {
      if (kind === 'tap') {
        triggerHaptic('light');
      } else {
        triggerHaptic(kind);
      }
      playUiSound(kind, soundEnabled);
    },
    [soundEnabled],
  );

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        soundEnabled,
        toggleSound,
        playFeedback,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
