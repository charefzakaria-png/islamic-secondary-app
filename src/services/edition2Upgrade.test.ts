import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import level1 from '../data/islamic/level1.json';
import level2 from '../data/islamic/level2.json';
import level3 from '../data/islamic/level3.json';
import studyExtras from '../data/islamic/studyExtras.json';
import { buildYouTubeEmbedUrl, buildYouTubeWatchUrl } from '../utils/youtubeLinks';
import type { IslamicCurriculumLesson, IslamicStudyExtras } from '../types/islamicLibrary';

const EXPECTED_ISLAMIC_WEBPS = [
  'welcome-hero.webp',
  'islamic-makkah.webp',
  'lessons-hub.webp',
  'mindmaps-hub.webp',
  'pdfs-hub.webp',
  'bac-annals.webp',
  'challenges-hub.webp',
  'challenge-aqeedah.webp',
  'challenge-quran.webp',
  'challenge-fiqh.webp',
  'challenge-society.webp',
  'challenge-comprehensive.webp',
  'traps-hunter.webp',
  'audio-reels.webp',
  'duel-arena.webp',
  'mistakes-bank.webp',
  'leaderboard-hub.webp',
  'certificates-hub.webp',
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

describe('Edition 2 (v1.3.0) — Islamic-Only Isolation, Assets, Embedded Video & Android Config', () => {
  const root = process.cwd();
  const portalsDir = path.join(root, 'public', 'images', 'portals');

  it('includes all 18 Islamic WebP assets and ZERO History & Geography assets', () => {
    for (const f of EXPECTED_ISLAMIC_WEBPS) {
      const p = path.join(portalsDir, f);
      expect(fs.existsSync(p), `Missing Islamic asset: ${f}`).toBe(true);
      const sz = fs.statSync(p).size;
      expect(sz).toBeGreaterThan(5_000);
      expect(sz).toBeLessThan(130_000);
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

  it('removes hardcoded school name from UI and enables Android WebView fullscreen video', () => {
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

    const manifest = fs.readFileSync(
      path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml'),
      'utf8',
    );
    expect(manifest).toContain('android:hardwareAccelerated="true"');

    const mainActivity = fs.readFileSync(
      path.join(root, 'android', 'app', 'src', 'main', 'java', 'dz', 'charef', 'islamicsecondary', 'MainActivity.java'),
      'utf8',
    );
    expect(mainActivity).toContain('onShowCustomView');
    expect(mainActivity).toContain('onHideCustomView');
  });
});
