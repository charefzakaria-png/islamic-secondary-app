import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const storageMap = vi.hoisted(() => new Map<string, string>());

vi.hoisted(() => {
  const mockStorage: Storage = {
    get length() {
      return storageMap.size;
    },
    clear() {
      storageMap.clear();
    },
    getItem(key: string) {
      return storageMap.has(key) ? storageMap.get(key)! : null;
    },
    key(index: number) {
      return Array.from(storageMap.keys())[index] ?? null;
    },
    removeItem(key: string) {
      storageMap.delete(key);
    },
    setItem(key: string, value: string) {
      storageMap.set(key, String(value));
    },
  };

  const mockLocation = {
    href: 'https://islamiya-secondary-charef.surge.sh/',
    origin: 'https://islamiya-secondary-charef.surge.sh',
    search: '',
    hash: '',
  };

  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'location', {
    value: mockLocation,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'window', {
    value: {
      localStorage: mockStorage,
      sessionStorage: mockStorage,
      location: mockLocation,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'document', {
    value: { documentElement: { setAttribute: vi.fn(), style: { setProperty: vi.fn() } } },
    configurable: true,
    writable: true,
  });
});

import {
  flushPendingSubmissions,
  getPendingSubmissions,
  getPendingSubmissionsCount,
  PENDING_SUBMISSIONS_KEY,
  recordStudentSubmission,
} from './studentSubmissions';

describe('Offline-First PWA & Pending Submissions Queue', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('queues student submissions in pending_submissions when offline', () => {
    const origNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: false },
      configurable: true,
      writable: true,
    });

    try {
      const saved = recordStudentSubmission({
        studentName: 'أمين بن علي',
        classGroup: '3 علوم تجريبية 1',
        subject: 'islamic',
        lessonOrChallenge: 'العقيدة الإسلامية وأثرها',
        groupCode: 'G01',
        correctCount: 18,
        totalQuestions: 20,
        durationSec: 120,
        wrongAnswers: [],
      });

      expect(saved.subject).toBe('islamic');
      expect(getPendingSubmissionsCount()).toBe(1);
      const pending = getPendingSubmissions();
      expect(pending).toHaveLength(1);
      expect(pending[0].studentName).toBe('أمين بن علي');
      expect(localStorage.getItem(PENDING_SUBMISSIONS_KEY)).toContain('أمين بن علي');
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        value: origNavigator,
        configurable: true,
        writable: true,
      });
    }
  });

  it('keeps pending_submissions intact when flushPendingSubmissions is called offline', async () => {
    const origNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: false },
      configurable: true,
      writable: true,
    });

    try {
      recordStudentSubmission({
        studentName: 'سارة قاسم',
        classGroup: '2 علوم تجريبية',
        subject: 'islamic',
        lessonOrChallenge: 'الوقف في الإسلام',
        groupCode: 'G16',
        correctCount: 10,
        totalQuestions: 10,
        durationSec: 90,
        wrongAnswers: [],
      });

      const res = await flushPendingSubmissions();
      expect(res.syncedCount).toBe(0);
      expect(res.remainingCount).toBe(1);
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        value: origNavigator,
        configurable: true,
        writable: true,
      });
    }
  });

  it('provides valid Arabic RTL PWA manifest.webmanifest and Offline Service Worker sw.js', () => {
    const rootDir = path.resolve(process.cwd());
    const manifestRaw = fs.readFileSync(
      path.join(rootDir, 'public', 'manifest.webmanifest'),
      'utf-8',
    );
    const manifest = JSON.parse(manifestRaw);

    expect(manifest.name).toContain('العلوم الإسلامية للتعليم الثانوي');
    expect(manifest.display).toBe('standalone');
    expect(manifest.dir).toBe('rtl');
    expect(manifest.lang).toBe('ar');
    expect(Array.isArray(manifest.icons) && manifest.icons.length > 0).toBe(true);

    const swRaw = fs.readFileSync(path.join(rootDir, 'public', 'sw.js'), 'utf-8');
    expect(swRaw).toContain('SKIP_WAITING');
    expect(swRaw).toContain('CacheFirst');
    expect(swRaw).toContain('StaleWhileRevalidate');
  });
});
