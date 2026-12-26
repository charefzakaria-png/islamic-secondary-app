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
    href: 'https://bac-islamiya-2027-charef.surge.sh/',
    origin: 'https://bac-islamiya-2027-charef.surge.sh',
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
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
    },
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'document', {
    value: { documentElement: { setAttribute: vi.fn(), style: {} } },
    configurable: true,
    writable: true,
  });
});

import { INITIAL_EXAM_GROUPS } from '../data/groups';
import { loadIslamicLevelLessons } from '../data/islamic';
import { ALL_INITIAL_QUESTIONS } from '../data/questions';
import { EDUCATIONAL_REELS } from '../data/reels';
import { TRAP_FILTER_TABS, TRAP_HUNTER_EXERCISES } from '../data/trapHunter';
import { bootstrapPlatform } from './api';

describe('Full Platform QA Integrity Verification', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('loads all 64 lessons safely across 3AS (18), 2AS (22), and 1AS (24) with zero external branding', async () => {
    const forbidden = /بن جبار|saidhammem|سعيد إسلامية|dzexams|ency-education/i;
    const [l3, l2, l1] = await Promise.all([
      loadIslamicLevelLessons(3),
      loadIslamicLevelLessons(2),
      loadIslamicLevelLessons(1),
    ]);

    expect(l3).toHaveLength(18);
    expect(l2).toHaveLength(22);
    expect(l1).toHaveLength(24);

    for (const lesson of [...l3, ...l2, ...l1]) {
      expect(lesson.id).toBeGreaterThan(0);
      expect(lesson.display.trim().length).toBeGreaterThan(0);
      expect(lesson.lesson).toBeDefined();
      expect(Array.isArray(lesson.mindMapTree)).toBe(true);
      expect(forbidden.test(JSON.stringify(lesson))).toBe(false);
    }
  });

  it('exposes all 23 dynamic challenge groups even when upgrading a legacy 13-group localStorage cache', async () => {
    // محاكاة مستخدم قديم مخزّن في جهازه 13 مجموعة فقط
    const legacy13Groups = INITIAL_EXAM_GROUPS.slice(0, 13);
    const legacy260Questions = ALL_INITIAL_QUESTIONS.filter((q) =>
      /^G(0[1-9]|1[0-3])$/.test(q.groupCode),
    );
    localStorage.setItem(
      'bac_islamiya_local_db_v1',
      JSON.stringify({
        students: {},
        groups: legacy13Groups,
        questions: legacy260Questions,
        attempts: {},
        results: [],
        certificates: [],
        adminTelegramIds: [],
        visits: [],
      }),
    );

    const payload = await bootstrapPlatform();
    expect(payload.groups).toHaveLength(23);
    expect(payload.groups.map((g) => g.code)).toContain('G14');
    expect(payload.groups.map((g) => g.code)).toContain('G23');
  });

  it('provides 30 accurate Trap Hunter exercises distributed across all 5 filter categories + 108 Islamic Reels', () => {
    expect(TRAP_HUNTER_EXERCISES).toHaveLength(30);
    expect(EDUCATIONAL_REELS).toHaveLength(108);

    const ids = new Set(TRAP_HUNTER_EXERCISES.map((ex) => ex.id));
    expect(ids.size).toBe(30);

    const filterCats = TRAP_FILTER_TABS.filter((t) => t.id !== 'all').map((t) => t.id);
    for (const cat of filterCats) {
      const count = TRAP_HUNTER_EXERCISES.filter((ex) => ex.filterCategory === cat).length;
      expect(count).toBeGreaterThanOrEqual(4);
    }
  });
});
