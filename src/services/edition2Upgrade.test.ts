import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { INITIAL_EXAM_GROUPS } from '../data/groups';
import level1 from '../data/islamic/level1.json';
import level2 from '../data/islamic/level2.json';
import level3 from '../data/islamic/level3.json';
import studyExtras from '../data/islamic/studyExtras.json';
import { EDUCATIONAL_REELS } from '../data/reels';
import { TRAP_HUNTER_EXERCISES } from '../data/trapHunter';
import { EDUCATIONAL_REELS_COUNT, TRAP_HUNTER_COUNT } from '../data/catalogCounts';
import {
  ISLAMIC_BOOK_PALETTE,
  cleanLessonBookTitle,
  getBookCoverForLesson,
  getBookTitleSizeClass,
} from '../components/IslamicLessonBookCard';
import {
  CHALLENGE_MOSQUE_CATALOG,
  getIslamicChallengePortalVisual,
} from '../utils/portalVisuals';
import { buildYouTubeEmbedUrl, buildYouTubeWatchUrl } from '../utils/youtubeLinks';
import type { IslamicCurriculumLesson, IslamicStudyExtras } from '../types/islamicLibrary';

const EXPECTED_ISLAMIC_WEBPS = [
  'welcome-hero.webp',
  'islamic-makkah.webp',
  'lessons-islamic-library.webp',
  'mindmaps-hub.webp',
  'pdfs-hub.webp',
  'bac-annals.webp',
  'challenges-hub.webp',
  'traps-hunter.webp',
  'audio-reels.webp',
  'duel-arena.webp',
  'mistakes-bank.webp',
  'leaderboard-medals.webp',
  'certificates-hub.webp',
];

const EXPECTED_BOOK_COVERS = [
  'book-cover-emerald.webp',
  'book-cover-navy.webp',
  'book-cover-burgundy.webp',
  'book-cover-teal.webp',
  'book-cover-brown.webp',
  'book-cover-olive.webp',
  'book-cover-plum.webp',
];

const BANNED_LEGACY_CHALLENGE_WEBPS = [
  'challenge-quran.webp',
  'challenge-aqeedah.webp',
  'challenge-fiqh.webp',
  'challenge-society.webp',
  'challenge-comprehensive.webp',
];

const FORBIDDEN_HG_FILES = [
  'history-geo-leaders.webp',
  'hg-figures.webp',
  'hg-dates.webp',
  'hg-terms.webp',
  'hg-economy.webp',
  'hg-comprehensive.webp',
  'android-app-card.webp',
];

describe('Edition 2 (v1.5.0) — Islamic-Only Isolation, 7 Book Covers, 23 Unique Mosques, Offline SW & Android CI', () => {
  const root = process.cwd();
  const portalsDir = path.join(root, 'public', 'images', 'portals');
  const booksDir = path.join(root, 'public', 'images', 'books');
  const mosquesDir = path.join(root, 'public', 'images', 'challenges', 'mosques');

  it('includes all 13 Islamic portal WebPs, 7 gilded book covers (<60KB), full-year 3AS PDF, and ZERO banned/HG assets', () => {
    for (const f of EXPECTED_ISLAMIC_WEBPS) {
      const p = path.join(portalsDir, f);
      expect(fs.existsSync(p), `Missing Islamic asset: ${f}`).toBe(true);
      const sz = fs.statSync(p).size;
      expect(sz).toBeGreaterThan(5_000);
      expect(sz).toBeLessThan(130_000);
    }

    expect(ISLAMIC_BOOK_PALETTE.length).toBe(7);
    for (const b of EXPECTED_BOOK_COVERS) {
      const bp = path.join(booksDir, b);
      expect(fs.existsSync(bp), `Missing book cover: ${b}`).toBe(true);
      const bsz = fs.statSync(bp).size;
      expect(bsz).toBeGreaterThan(10_000);
      expect(bsz, `Book cover >= 60KB: ${b}`).toBeLessThan(61_440);
    }

    // Verify zero adjacent book cover color duplicates across 2-col and 3-col grids
    const sampleL3 = level3 as unknown as IslamicCurriculumLesson[];
    const colors = sampleL3.map((l, idx) => getBookCoverForLesson(l, idx).id);
    expect(new Set(colors).size).toBe(7);
    for (let i = 0; i < colors.length; i++) {
      if (i > 0) expect(colors[i]).not.toBe(colors[i - 1]);
      if (i >= 2) expect(colors[i]).not.toBe(colors[i - 2]);
      if (i >= 3) expect(colors[i]).not.toBe(colors[i - 3]);
    }

    expect(cleanLessonBookTitle('03. الإسلام والرسالات السماوية')).toBe('الإسلام والرسالات السماوية');
    expect(getBookTitleSizeClass('الوقف في الإسلام')).toContain('15px');

    const pdfPath = path.join(root, 'public', 'assets', 'islamic', 'docs', 'summary-3as-charef.pdf');
    expect(fs.existsSync(pdfPath)).toBe(true);
    expect(fs.statSync(pdfPath).size).toBeGreaterThan(500_000);

    expect(EDUCATIONAL_REELS_COUNT).toBe(EDUCATIONAL_REELS.length);
    expect(TRAP_HUNTER_COUNT).toBe(TRAP_HUNTER_EXERCISES.length);

    for (const banned of BANNED_LEGACY_CHALLENGE_WEBPS) {
      expect(
        fs.existsSync(path.join(portalsDir, banned)),
        `Banned legacy challenge image found in Edition 2: ${banned}`,
      ).toBe(false);
    }
    for (const forbidden of FORBIDDEN_HG_FILES) {
      expect(
        fs.existsSync(path.join(portalsDir, forbidden)),
        `Forbidden HG asset found in Edition 2: ${forbidden}`,
      ).toBe(false);
    }
    expect(fs.existsSync(path.join(root, 'src', 'data', 'history_geo'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'src', 'pages', 'HistoryGeoHubPage.tsx'))).toBe(false);
  });

  it('maps all 23 challenge groups (G01-G23) to 23 100%-unique local mosque WebPs (<=95KB) with 0% duplication', () => {
    expect(CHALLENGE_MOSQUE_CATALOG.length).toBe(23);
    expect(INITIAL_EXAM_GROUPS.length).toBe(23);

    const usedSrcs = new Set<string>();
    for (const grp of INITIAL_EXAM_GROUPS) {
      const visual = getIslamicChallengePortalVisual(grp);
      expect(visual.src).toMatch(/^\/images\/challenges\/mosques\/mosque-\d{2}\.webp$/);
      expect(usedSrcs.has(visual.src), `Duplicate mosque background on ${grp.code}: ${visual.src}`).toBe(false);
      usedSrcs.add(visual.src);

      const diskPath = path.join(mosquesDir, path.basename(visual.src));
      expect(fs.existsSync(diskPath), `Missing mosque file: ${visual.src}`).toBe(true);
      const stat = fs.statSync(diskPath);
      expect(stat.size).toBeGreaterThan(20_000);
      expect(stat.size, `Mosque too heavy (>95KB): ${visual.src}`).toBeLessThanOrEqual(97_280);
    }
    expect(usedSrcs.size).toBe(23);
  });

  it('precaches all 7 book covers, 23 unique mosques, and PDF in sw.js with skipWaiting & clients.claim', () => {
    const sw = fs.readFileSync(path.join(root, 'public', 'sw.js'), 'utf8');
    expect(sw).toContain('self.skipWaiting()');
    expect(sw).toContain('self.clients.claim()');
    expect(sw).toContain('/assets/islamic/docs/summary-3as-charef.pdf');
    for (const b of EXPECTED_BOOK_COVERS) {
      expect(sw).toContain(`/images/books/${b}`);
    }
    for (let i = 1; i <= 23; i++) {
      expect(sw).toContain(`/images/challenges/mosques/mosque-${String(i).padStart(2, '0')}.webp`);
    }
    for (const banned of BANNED_LEGACY_CHALLENGE_WEBPS) {
      expect(sw).not.toContain(banned);
    }
  });

  it('has 64 unique verified YouTube videos and embeds with youtube-nocookie fullscreen params', () => {
    const all = [
      ...(level3 as unknown as IslamicCurriculumLesson[]),
      ...(level2 as unknown as IslamicCurriculumLesson[]),
      ...(level1 as unknown as IslamicCurriculumLesson[]),
    ];
    expect(all.length).toBe(64);
    const seen = new Set<string>();
    for (const l of all) {
      expect(l.youtubeId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(l.youtubeUrl).toBe(buildYouTubeWatchUrl(l.youtubeId!));
      expect(seen.has(l.youtubeId!)).toBe(false);
      seen.add(l.youtubeId!);
    }
    const embed = buildYouTubeEmbedUrl(all[0].youtubeId!, true);
    expect(embed).toContain('https://www.youtube-nocookie.com/embed/');
    expect(embed).toContain('playsinline=1');
    expect(embed).toContain('fs=1');
    expect(embed).toContain('modestbranding=1');
    expect(embed).toContain('rel=0');
  });

  it('provides per-lesson 6-axis summaries and balanced flashcards for all 64 lessons', () => {
    const extras = studyExtras as unknown as IslamicStudyExtras;
    const expected: Record<'1' | '2' | '3', number> = { '1': 24, '2': 22, '3': 18 };
    for (const lvl of ['3', '2', '1'] as const) {
      const fcs = extras.flashcards[lvl];
      const revs = extras.review[lvl];
      expect(new Set(fcs.map((c) => c.lessonId)).size).toBe(expected[lvl]);
      expect(revs.length).toBe(expected[lvl]);
      const rulings = fcs.filter((c) => c.category === 'أحكام وفوائد').length;
      expect(rulings / fcs.length).toBeLessThanOrEqual(0.15);
      for (const r of revs) {
        expect(r.taarifat && r.dalil && r.coreElements && r.effectsAndMaqasid && r.distinctionsAndTips).toBeTruthy();
      }
    }
  });

  it('removes hardcoded school name from UI and configures Android WebView fullscreen video cleanly in CI and local builds', () => {
    for (const rel of [
      'src/pages/OnboardingAndHome.tsx',
      'src/layouts/AppLayout.tsx',
      'src/components/RichIslamicContent.tsx',
      'src/pages/StudentProgressPages.tsx',
      'src/services/api.ts',
    ]) {
      const txt = fs.readFileSync(path.join(root, rel), 'utf8');
      expect(txt.includes('قدوري'), `Unexpected school name in ${rel}`).toBe(false);
    }

    // Always verify prepare-android-assets.mjs (committed in Git, runs on GitHub Actions CI)
    const prepScript = fs.readFileSync(path.join(root, 'scripts', 'prepare-android-assets.mjs'), 'utf8');
    expect(prepScript).toContain('android:hardwareAccelerated="true"');
    expect(prepScript).toContain('onShowCustomView');
    expect(prepScript).toContain('onHideCustomView');

    // When android/ exists locally (post cap add), also verify generated native files directly
    const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
    if (fs.existsSync(manifestPath)) {
      const manifest = fs.readFileSync(manifestPath, 'utf8');
      expect(manifest).toContain('android:hardwareAccelerated="true"');
    }
    const mainActivityPath = path.join(
      root,
      'android',
      'app',
      'src',
      'main',
      'java',
      'dz',
      'charef',
      'islamicsecondary',
      'MainActivity.java',
    );
    if (fs.existsSync(mainActivityPath)) {
      const mainActivity = fs.readFileSync(mainActivityPath, 'utf8');
      expect(mainActivity).toContain('onShowCustomView');
      expect(mainActivity).toContain('onHideCustomView');
    }
  });
});
