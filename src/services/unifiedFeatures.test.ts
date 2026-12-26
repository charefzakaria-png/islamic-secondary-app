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
    protocol: 'https:',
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

import { computeBacCountdown } from '../components/BacCountdownCard';
import {
  clearAdminSessionPin,
  fetchStudentEncouragements,
  formatAdminRpcError,
  getAdminSessionPin,
  getCachedAppConfig,
  markEncouragementSeen,
  getSeenEncouragementIds,
  sendTeacherEncouragement,
  setAdminSessionPin,
  updateAdminAppConfig,
} from './appConfigAndEncouragement';
import { APP_EDITION, detectSourcePlatform, isNewerVersion } from './appPlatform';
import { recordStudentSubmission } from './studentSubmissions';

describe('Unified Editions, Encouragement, BAC Countdown & App Update Config', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('compares semantic versions accurately for PWA and APK update notifications', () => {
    expect(isNewerVersion('1.2.0', '1.1.0')).toBe(true);
    expect(isNewerVersion('2.0.0', '1.9.9')).toBe(true);
    expect(isNewerVersion('1.1.0', '1.1.0')).toBe(false);
    expect(isNewerVersion('1.0.9', '1.1.0')).toBe(false);
  });

  it('detects Capacitor Android APK platform accurately', () => {
    (window as any).Capacitor = { isNativePlatform: () => true };
    try {
      expect(detectSourcePlatform()).toBe('android_apk');
    } finally {
      delete (window as any).Capacitor;
    }
    expect(detectSourcePlatform()).toBe('web');
  });

  it('computes BAC 2027 countdown days/hours/minutes cleanly and supports admin date updates', async () => {
    const now = Date.parse('2027-06-10T08:00:00+01:00');
    const parts = computeBacCountdown('2027-06-15T08:00:00+01:00', now);
    expect(parts.isPast).toBe(false);
    expect(parts.days).toBe(5);
    expect(parts.hours).toBe(0);

    await updateAdminAppConfig({
      bacExamDate: '2027-06-20T08:00:00+01:00',
      latestVersion: '1.3.0',
    });
    const updated = getCachedAppConfig();
    expect(updated.bacExamDate).toBe('2027-06-20T08:00:00+01:00');
    expect(updated.latestVersion).toBe('1.3.0');
  });

  it('tags submissions with appEdition & sourcePlatform and delivers teacher encouragement to the student', async () => {
    const sub = recordStudentSubmission({
      studentName: 'أنس ميموني',
      classGroup: '3 علوم تجريبية 1',
      subject: 'islamic',
      lessonOrChallenge: 'العقيدة الإسلامية وأثرها',
      groupCode: 'G01',
      correctCount: 19,
      totalQuestions: 20,
      durationSec: 110,
      wrongAnswers: [],
    });

    expect(sub.appEdition).toBe(APP_EDITION);
    expect(sub.sourcePlatform).toBe('web');

    await sendTeacherEncouragement({
      submissionId: sub.id,
      teacherBadge: 'أحسنت يا بطل 🏆',
      teacherEncouragement: 'أداء مشرّف جداً يا أنس، واصل نحو الامتياز!',
    });

    const received = await fetchStudentEncouragements({
      telegramId: sub.telegramId,
      studentName: 'أنس ميموني',
    });
    expect(received).toHaveLength(1);
    expect(received[0].teacherBadge).toBe('أحسنت يا بطل 🏆');
    expect(received[0].teacherEncouragement).toContain('أداء مشرّف');

    markEncouragementSeen(received[0].id);
    expect(getSeenEncouragementIds()).toContain(received[0].id);
  });

  it('stores admin PIN temporarily in sessionStorage and formats unauthorized RPC errors clearly', () => {
    setAdminSessionPin('test-pin-999');
    expect(getAdminSessionPin()).toBe('test-pin-999');
    clearAdminSessionPin();
    expect(getAdminSessionPin()).toBe('');

    const msg = formatAdminRpcError(
      new Error('الرمز السري غير صحيح (Unauthorized)'),
      'خطأ افتراضي',
    );
    expect(msg).toContain('الرمز السري');
  });
});
