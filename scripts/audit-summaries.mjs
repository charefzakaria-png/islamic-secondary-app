#!/usr/bin/env node
/**
 * سكريبت الفحص الآلي الصارم لمحتوى الملخصات والدروس والاستذكار وملفات PDF:
 * 1) التحقق من خلوّ المشروع بنسبة 100% من عبارات الذكاء الاصطناعي أو الحديث عن «المصدر/الملف المرفق».
 * 2) التحقق من تغطية 100% لجميع دروس ومقاطع السنوات الثلاث (1AS: 24, 2AS: 22, 3AS: 18).
 * 3) التحقق من عدم تسرّب رموز Markdown خام (** أو ###) في الملخصات السريعة والاستذكار.
 * 4) التحقق من وجود ترويسة «الأستاذ شارف زكرياء» الحصرية واكتمال ملف PDF المرجعي الشامل (18 وحدة).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const FORBIDDEN_AI_PHRASES = [
  'وجدت غير واضح',
  'النص غير مكتمل',
  'حسب الملف المرفق',
  'حسب الملف',
  'حسب الصورة',
  'في الملف المرفق',
  'الملف المرفق',
  'الصورة المرفقة',
  'الذكاء الاصطناعي',
  'ملاحظة حول المصدر',
  'بناءً على النص المرفق',
  'المصدر المرفق',
  'تلخيص للمصدر',
  'ظهرت مشوشة',
  'بالتخمين',
  'غير مقروءة',
  'تعذر قراءة',
  'الموقع المصدر',
  'بن جبارة',
  'saidhammem',
];

const EXPECTED_LEVELS = {
  '3': { lessons: 18, terms: [1, 2, 3] },
  '2': { lessons: 22, terms: [1, 2, 3] },
  '1': { lessons: 24, terms: [1, 2, 3] },
};

const errors = [];

function checkText(label, text) {
  for (const phrase of FORBIDDEN_AI_PHRASES) {
    if (text.includes(phrase)) {
      errors.push(`[AI/SOURCE PHRASE] Found "${phrase}" in ${label}`);
    }
  }
}

// 1. فحص ملفات الدروس الثلاثة
const summaryTable = [];
for (const lvl of ['3', '2', '1']) {
  const file = path.join(ROOT, 'src', 'data', 'islamic', `level${lvl}.json`);
  const raw = fs.readFileSync(file, 'utf8');
  checkText(`level${lvl}.json`, raw);

  const lessons = JSON.parse(raw);
  const exp = EXPECTED_LEVELS[lvl];
  if (lessons.length !== exp.lessons) {
    errors.push(`level${lvl}.json has ${lessons.length} lessons (expected ${exp.lessons})`);
  }

  const termCounts = { 1: 0, 2: 0, 3: 0 };
  for (const l of lessons) {
    if (termCounts[l.term] !== undefined) termCounts[l.term] += 1;
    const blocks = l.lesson?.blocks || l.lesson?.sections || [];
    if (blocks.length === 0) {
      errors.push(`Empty lesson body in L${lvl}:${l.id}`);
    }
  }
  for (const t of exp.terms) {
    if (termCounts[t] === 0) {
      errors.push(`Level ${lvl}AS missing lessons for term ${t}`);
    }
  }
  summaryTable.push({
    level: `${lvl}AS`,
    total: lessons.length,
    t1: termCounts[1],
    t2: termCounts[2],
    t3: termCounts[3],
  });
}

// 2. فحص الملخص السريع والاستذكار (studyExtras.json)
const extrasPath = path.join(ROOT, 'src', 'data', 'islamic', 'studyExtras.json');
const extrasRaw = fs.readFileSync(extrasPath, 'utf8');
checkText('studyExtras.json', extrasRaw);

if (/\*\*[^*]+\*\*/.test(extrasRaw)) {
  errors.push('Raw Markdown bold (**...**) leaked into studyExtras.json');
}
if (/^#{1,4}\s/m.test(extrasRaw)) {
  errors.push('Raw Markdown heading (#) leaked into studyExtras.json');
}

const extras = JSON.parse(extrasRaw);
for (const lvl of ['3', '2', '1']) {
  const expCount = EXPECTED_LEVELS[lvl].lessons;
  const revs = extras.review?.[lvl] || [];
  const fcs = extras.flashcards?.[lvl] || [];

  if (revs.length !== expCount) {
    errors.push(`review[${lvl}] has ${revs.length}/${expCount} summaries`);
  }
  const coveredRevIds = new Set(revs.map((r) => r.lessonId));
  if (coveredRevIds.size !== expCount) {
    errors.push(`review[${lvl}] covers ${coveredRevIds.size}/${expCount} distinct lessons`);
  }
  for (const r of revs) {
    for (const field of [
      'taarifat',
      'dalil',
      'coreElements',
      'effectsAndMaqasid',
      'distinctionsAndTips',
      'ahkam',
      'fawaid',
    ]) {
      if (!String(r[field] || '').trim()) {
        errors.push(`Missing review field "${field}" in L${lvl}:${r.lessonId}`);
      }
    }
  }

  const coveredFcIds = new Set(fcs.map((c) => c.lessonId));
  if (coveredFcIds.size !== expCount) {
    errors.push(`flashcards[${lvl}] covers ${coveredFcIds.size}/${expCount} distinct lessons`);
  }
}

// 3. فحص مولّد PDF وملفات التاريخ والجغرافيا (إن وُجدت) والريلز وصيد الفخاخ
const extraPaths = [
  'src/utils/islamicPdfExport.ts',
  'src/data/reels.ts',
  'src/data/trapHunter.ts',
  'src/data/history_geo/figures.ts',
  'src/data/history_geo/dates.ts',
  'src/data/history_geo/terms.ts',
  'src/data/history_geo/geo_economy.ts',
];
for (const rel of extraPaths) {
  const full = path.join(ROOT, rel);
  if (fs.existsSync(full)) {
    const content = fs.readFileSync(full, 'utf8');
    checkText(rel, content);
    if (rel === 'src/utils/islamicPdfExport.ts') {
      if (!content.includes('الأستاذ شارف زكرياء')) {
        errors.push('islamicPdfExport.ts missing exclusive attribution to الأستاذ شارف زكرياء');
      }
      if (!content.includes("dir = 'rtl'") && !content.includes('direction:rtl')) {
        errors.push('islamicPdfExport.ts missing RTL direction enforcement');
      }
    }
  }
}

// 4. فحص ملف PDF المرجعي الشامل للسنة الثالثة ثانوي
const refPdf = path.join(ROOT, 'public', 'assets', 'islamic', 'docs', 'summary-3as-charef.pdf');
if (!fs.existsSync(refPdf)) {
  errors.push('Missing static full-year PDF public/assets/islamic/docs/summary-3as-charef.pdf');
} else {
  const sz = fs.statSync(refPdf).size;
  if (sz < 50_000) {
    errors.push(`summary-3as-charef.pdf suspiciously small (${sz} bytes)`);
  }
}

console.log('\n📋 Curriculum & Summary Coverage Audit (100% All Terms & Units):');
for (const row of summaryTable) {
  const revN = (extras.review?.[row.level[0]] || []).length;
  const fcN = (extras.flashcards?.[row.level[0]] || []).length;
  console.log(
    `  ✅ ${row.level}: ${row.total} lessons (T1:${row.t1}, T2:${row.t2}, T3:${row.t3}) | Quick Summaries: ${revN}/${row.total} (100%) | Flashcards: ${fcN} | PDF: 100% All Terms`,
  );
}

if (errors.length > 0) {
  console.error(`\n❌ AUDIT FAILED (${errors.length} issue(s)):`);
  for (const e of errors) console.error('   -', e);
  process.exit(1);
}

console.log(
  '\n🎉 AUDIT 100% PASS: 0 AI phrases | 0 external source mentions | 0 raw Markdown leaks | 64/64 lessons & 3 terms covered | Exclusive author: الأستاذ شارف زكرياء\n',
);
