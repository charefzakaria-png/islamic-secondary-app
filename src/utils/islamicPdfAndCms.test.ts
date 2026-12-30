import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockStore = vi.hoisted(() => {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };

  Object.defineProperty(globalThis, 'localStorage', {
    value: mockLocalStorage,
    configurable: true,
    writable: true,
  });

  Object.defineProperty(globalThis, 'window', {
    value: {
      localStorage: mockLocalStorage,
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
    },
    configurable: true,
    writable: true,
  });

  if (typeof globalThis.CustomEvent === 'undefined') {
    Object.defineProperty(globalThis, 'CustomEvent', {
      value: class CustomEvent {
        type: string;
        constructor(type: string) {
          this.type = type;
        }
      },
      configurable: true,
      writable: true,
    });
  }

  return { store };
});

import { loadIslamicLevelLessons } from '../data/islamic';
import {
  adminDeleteCurriculumLesson,
  adminResetCurriculumLesson,
  adminUpsertCurriculumLesson,
} from '../services/curriculumCms';
import {
  PDF_BRAND_HEADER,
  buildLessonPrintBlocks,
  packBlockHeightsIntoPages,
  sanitizePdfFilename,
} from './islamicPdfExport';

describe('Arabic RTL PDF Export & Admin Live Curriculum CMS', () => {
  beforeEach(() => {
    mockStore.store.clear();
  });

  it('builds valid RTL HTML print blocks with page-break protection for all 3 levels (3AS, 2AS, 1AS)', async () => {
    expect(PDF_BRAND_HEADER).toBe('إعداد وإشراف: الأستاذ شارف زكرياء');
    expect(sanitizePdfFilename('ملخص 3 ثانوي: العقيدة')).toBe('ملخص_3_ثانوي-_العقيدة.pdf');

    for (const lvl of [3, 2, 1] as const) {
      const lessons = await loadIslamicLevelLessons(lvl);
      expect(lessons.length).toBeGreaterThan(0);

      const sampleLesson = lessons[0];
      const blocks = buildLessonPrintBlocks(sampleLesson);
      expect(blocks.length).toBeGreaterThanOrEqual(2);

      const combinedHtml = blocks.map((b) => b.html).join('\n');
      expect(combinedHtml).toContain('page-break-inside:avoid');
      expect(combinedHtml).toContain(sampleLesson.lesson.fullTitle || sampleLesson.lesson.title || sampleLesson.display);
      expect(combinedHtml).toContain('خلاصة المخطط الذهني للوحدة');
      expect(combinedHtml).not.toContain('**');
      expect(combinedHtml).not.toContain('###');
    }

    // Verify smart page-packing never overflows A4 content budget
    const pages = packBlockHeightsIntoPages([400, 420, 300, 350, 500], 950);
    expect(pages).toEqual([[0, 1], [2, 3], [4]]);
  });

  it('supports Admin add, edit, mindmap update, delete, and reset with instant student view sync', async () => {
    const initial2AS = await loadIslamicLevelLessons(2);
    const baseCount = initial2AS.length;
    const targetLesson = initial2AS[0];

    // 1) Admin edits existing 2AS lesson title + interactive mindmap branches
    await adminUpsertCurriculumLesson({
      ...targetLesson,
      display: '1. درس معدّل من لوحة الأستاذ',
      title: '1. درس معدّل من لوحة الأستاذ',
      mindMapTree: [
        { title: 'محور تجريبي جديد', subItems: ['عنصر اختبار حفظ 1', 'عنصر اختبار حفظ 2'] },
      ],
    });

    const afterEdit = await loadIslamicLevelLessons(2, { forceRefresh: true });
    expect(afterEdit[0].display).toBe('1. درس معدّل من لوحة الأستاذ');
    expect(afterEdit[0].mindMapTree[0].title).toBe('محور تجريبي جديد');

    // 2) Admin adds a brand-new lesson to 2AS
    const newId = baseCount + 1;
    await adminUpsertCurriculumLesson({
      id: newId,
      level: 2,
      term: 3,
      title: `${newId}. وحدة إضافية للمراجعة`,
      display: `${newId}. وحدة إضافية للمراجعة`,
      lesson: {
        kind: 'sections',
        title: `${newId}. وحدة إضافية للمراجعة`,
        sections: [{ title: 'ملخص الوحدة', content: 'محتوى تجريبي من إعداد الأستاذ شارف زكرياء' }],
      },
      mindMapTree: [{ title: 'المحور الرئيسي', subItems: ['نقطة 1'] }],
    });

    const afterAdd = await loadIslamicLevelLessons(2, { forceRefresh: true });
    expect(afterAdd.length).toBe(baseCount + 1);
    expect(afterAdd.some((l) => l.id === newId && l.display.includes('وحدة إضافية'))).toBe(true);

    // 3) Admin deletes the newly added lesson
    await adminDeleteCurriculumLesson(2, newId);
    const afterDelete = await loadIslamicLevelLessons(2, { forceRefresh: true });
    expect(afterDelete.length).toBe(baseCount);
    expect(afterDelete.some((l) => l.id === newId)).toBe(false);

    // 4) Admin resets the edited lesson back to original curriculum content
    await adminResetCurriculumLesson(2, targetLesson.id);
    const afterReset = await loadIslamicLevelLessons(2, { forceRefresh: true });
    expect(afterReset[0].display).toBe(targetLesson.display);
  });
});
