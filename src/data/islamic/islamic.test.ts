import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ISLAMIC_LEVELS,
  loadIslamicBacGallery,
  loadIslamicLevelLessons,
  loadIslamicStudyExtras,
} from './index';
import { TERM_EXAMS_BANK } from './termExams';

const FORBIDDEN_BRANDS = /(بن جبار|سعيد إسلامية|saidhammem|dzexams|ency-education|بوقفطان|workers\.dev)/i;
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

function assertLocalImageExists(relUrl: string) {
  expect(relUrl).toMatch(/^\/assets\/islamic\/(maps|bac|mock)\/[a-z0-9_]+\.webp$/i);
  const diskPath = path.join(PUBLIC_DIR, relUrl.replace(/^\//, ''));
  expect(fs.existsSync(diskPath), `Missing image on disk: ${relUrl}`).toBe(true);
  expect(fs.statSync(diskPath).size, `Empty image on disk: ${relUrl}`).toBeGreaterThan(0);
}

describe('Islamic Curriculum Library (1AS / 2AS / 3AS) & Original Image Assets', () => {
  it('loads complete curriculum units for all 3 secondary levels with 3AS default first', async () => {
    expect(ISLAMIC_LEVELS[0].level).toBe(3);

    const [l3, l2, l1, extras] = await Promise.all([
      loadIslamicLevelLessons(3),
      loadIslamicLevelLessons(2),
      loadIslamicLevelLessons(1),
      loadIslamicStudyExtras(),
    ]);

    expect(l3.length).toBe(18);
    expect(l2.length).toBe(22);
    expect(l1.length).toBe(24);
    expect(extras.comprehensiveQuiz.length).toBe(180);

    const totalBac3 = l3.reduce((s, l) => s + (l.bac?.length || 0), 0);
    expect(totalBac3).toBeGreaterThanOrEqual(190);
  });

  it('contains zero third-party source branding in metadata/text and attributes supervision cleanly', async () => {
    const [l3, l2, l1, extras, gallery] = await Promise.all([
      loadIslamicLevelLessons(3),
      loadIslamicLevelLessons(2),
      loadIslamicLevelLessons(1),
      loadIslamicStudyExtras(),
      loadIslamicBacGallery(),
    ]);

    const blob = JSON.stringify([l3, l2, l1, extras, gallery, TERM_EXAMS_BANK]);
    expect(FORBIDDEN_BRANDS.test(blob)).toBe(false);
    expect(JSON.stringify(l3)).toContain('الأستاذ شارف زكرياء');
    expect(JSON.stringify(l3)).toContain('أبي سعيد الخدري');
  });

  it('keeps only the 17 clean 3AS visual mindmaps and provides interactive mindMapTree for all 64 lessons (3AS/2AS/1AS)', async () => {
    const [l3, l2, l1] = await Promise.all([
      loadIslamicLevelLessons(3),
      loadIslamicLevelLessons(2),
      loadIslamicLevelLessons(1),
    ]);

    // Confirm watermarked 2AS mindmap images are completely deleted from public/assets/islamic/maps
    const mapsDir = path.join(PUBLIC_DIR, 'assets', 'islamic', 'maps');
    const diskMapFiles = fs.readdirSync(mapsDir);
    expect(diskMapFiles.some((f) => f.startsWith('l2as_mindmap_'))).toBe(false);
    expect(diskMapFiles.length).toBe(17);

    const uniqueL3Maps = new Set<string>();
    for (const lesson of l3) {
      expect(lesson.mindmapImage).toBeDefined();
      assertLocalImageExists(lesson.mindmapImage!);
      uniqueL3Maps.add(lesson.mindmapImage!);
      expect((lesson.mindMapTree || []).length).toBeGreaterThanOrEqual(2);
    }
    expect(uniqueL3Maps.size).toBe(17);

    // 2AS & 1AS use clean code-built interactive mindmaps with zero external watermarked images
    for (const lesson of [...l2, ...l1]) {
      expect(lesson.mindmapImage).toBeUndefined();
      expect((lesson.mindMapTree || []).length).toBeGreaterThanOrEqual(3);
    }
  });

  it('links all 86 official BAC pages (2015-2026) and all 122 trial BAC pages in strict sequence', async () => {
    const gallery = await loadIslamicBacGallery();

    expect(gallery.official.length).toBe(12);
    expect(gallery.official.map((y) => y.year)).toEqual([
      2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015,
    ]);

    let officialPagesCount = 0;
    for (const y of gallery.official) {
      for (const arr of [y.s1, y.s1Key, y.s2, y.s2Key]) {
        expect(arr.length).toBeGreaterThan(0);
        arr.forEach((src, idx) => {
          expect(src).toContain(`_p${idx + 1}.webp`);
          assertLocalImageExists(src);
          officialPagesCount += 1;
        });
      }
    }
    expect(officialPagesCount).toBe(86);

    expect(gallery.mockExams.length).toBe(15);
    expect(gallery.mockSeries.length).toBe(30);

    let mockExamPagesCount = 0;
    for (const m of gallery.mockExams) {
      for (const arr of [m.s1, m.s2, m.key]) {
        arr.forEach((src, idx) => {
          expect(src).toContain(`_p${idx + 1}.webp`);
          assertLocalImageExists(src);
          mockExamPagesCount += 1;
        });
      }
    }
    expect(mockExamPagesCount).toBe(62);

    let mockSeriesPagesCount = 0;
    for (const m of gallery.mockSeries) {
      for (const arr of [m.s1, m.key]) {
        arr.forEach((src, idx) => {
          expect(src).toContain(`_p${idx + 1}.webp`);
          assertLocalImageExists(src);
          mockSeriesPagesCount += 1;
        });
      }
    }
    expect(mockSeriesPagesCount).toBe(60);
  });

  it('covers all 3 levels and trimesters in the Term Exams Bank', () => {
    for (const lvl of [3, 2, 1] as const) {
      for (const term of [1, 2, 3] as const) {
        const matches = TERM_EXAMS_BANK.filter(
          (p) => p.level === lvl && p.term === term,
        );
        expect(matches.length).toBeGreaterThan(0);
      }
    }
  });
});
