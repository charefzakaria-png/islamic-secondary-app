import fs from 'node:fs';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';

const esc = (v) => `'${String(v ?? '').replace(/'/g, "''")}'`;

const toJs = (filePath) => {
  const raw = fs.readFileSync(filePath, 'utf8');
  const js = stripTypeScriptTypes(raw, { mode: 'strip' });
  return js
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(const|let|var)\s+/gm, 'var ')
    .replace(/^\s*export\s+function\s+/gm, 'function ');
};

const sandbox = { console };
vm.createContext(sandbox);

vm.runInContext(toJs('src/data/history_geo/helpers.ts'), sandbox);
for (const f of ['figures.ts', 'dates.ts', 'terms.ts', 'geo_economy.ts']) {
  vm.runInContext(toJs(`src/data/history_geo/${f}`), sandbox);
}

const HG_GROUPS = [
  {
    code: 'HG-FIG',
    title: 'تحدي الشخصيات التاريخية',
    subtitle: 'من هي الشخصية؟ • الحرب الباردة والثورة الجزائرية',
    description:
      'اختبر إتقانك لأبرز شخصيات المعسكرين وقادة الحركة الوطنية والثورة التحريرية الجزائرية مع تعليل تاريخي دقيق لكل إجابة.',
    category: 'figures',
    difficulty: 'متوسط',
    durationMin: 20,
    sortOrder: 101,
  },
  {
    code: 'HG-DAT',
    title: 'تحدي التواريخ والأحداث',
    subtitle: 'متى وقع الحدث / ما حدث في هذا التاريخ؟',
    description:
      'مراجعة شاملة للتواريخ المعلمية الرسمية في الحرب الباردة والثورة الجزائرية من 1945 إلى تفكك الاتحاد السوفياتي 1991.',
    category: 'dates',
    difficulty: 'متوسط',
    durationMin: 20,
    sortOrder: 102,
  },
  {
    code: 'HG-TRM',
    title: 'تحدي المصطلحات والمفاهيم',
    subtitle: 'تاريخ وجغرافيا • ضبط المفاهيم الأساسية',
    description:
      'أسئلة دقيقة في مصطلحات الحرب الباردة والثورة التحريرية واقتصاد العولمة والبورصة ومؤشرات التنمية.',
    category: 'terms',
    difficulty: 'متوسط',
    durationMin: 20,
    sortOrder: 103,
  },
  {
    code: 'HG-GEO',
    title: 'تحدي الجغرافيا والاقتصاد',
    subtitle: 'التقدم والتخلف، المواد الاستراتيجية والقوى الكبرى',
    description:
      'اختبر فهمك لأسواق البترول والقمح، والولايات المتحدة، والاتحاد الأوروبي، ومنطقة شرق وجنوب شرق آسيا.',
    category: 'geo_economy',
    difficulty: 'متقدم',
    durationMin: 20,
    sortOrder: 104,
  },
];

const seen = new Set();
const questions = [];
for (const val of Object.values(sandbox)) {
  if (Array.isArray(val)) {
    for (const item of val) {
      if (
        item &&
        typeof item === 'object' &&
        item.code &&
        item.questionText &&
        item.options &&
        !seen.has(item.code)
      ) {
        seen.add(item.code);
        questions.push(item);
      }
    }
  }
}
questions.sort((a, b) => a.code.localeCompare(b.code));

const lines = ['BEGIN;'];

for (const g of HG_GROUPS) {
  lines.push(
    `INSERT INTO public.exam_groups (code, subject, title, subtitle, description, category, difficulty, duration_min, sort_order, is_published, is_open) VALUES (${esc(g.code)}, 'history_geo', ${esc(g.title)}, ${esc(g.subtitle)}, ${esc(g.description)}, ${esc(g.category)}, ${esc(g.difficulty)}, ${g.durationMin}, ${g.sortOrder}, false, true) ON CONFLICT (code) DO UPDATE SET subject = EXCLUDED.subject, title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, description = EXCLUDED.description, category = EXCLUDED.category, difficulty = EXCLUDED.difficulty, duration_min = EXCLUDED.duration_min, sort_order = EXCLUDED.sort_order, is_open = EXCLUDED.is_open;`,
  );
  lines.push(
    `INSERT INTO public.exams (group_id, title, question_count, duration_min, passing_score, is_active) SELECT id, ${esc(g.title)}, 20, ${g.durationMin}, 10.00, true FROM public.exam_groups WHERE code = ${esc(g.code)} ON CONFLICT (group_id, title) DO UPDATE SET question_count = EXCLUDED.question_count, duration_min = EXCLUDED.duration_min;`,
  );
}

for (const q of questions) {
  lines.push(
    `INSERT INTO public.questions (code, subject, group_id, lesson_name, question_type, question_text, difficulty, explanation, wrong_options_note, reference_source, page_number, is_reviewed) SELECT ${esc(q.code)}, 'history_geo', id, ${esc(q.lessonName)}, ${esc(q.questionType)}, ${esc(q.questionText)}, ${esc(q.difficulty)}, ${esc(q.explanation)}, ${esc(q.wrongOptionsNote || '')}, ${esc(q.referenceSource || '')}, ${esc(q.pageNumber || '')}, true FROM public.exam_groups WHERE code = ${esc(q.groupCode)} ON CONFLICT (code) DO UPDATE SET subject = EXCLUDED.subject, lesson_name = EXCLUDED.lesson_name, question_type = EXCLUDED.question_type, question_text = EXCLUDED.question_text, difficulty = EXCLUDED.difficulty, explanation = EXCLUDED.explanation, wrong_options_note = EXCLUDED.wrong_options_note, reference_source = EXCLUDED.reference_source, page_number = EXCLUDED.page_number, is_reviewed = true;`,
  );
  for (const key of ['A', 'B', 'C', 'D']) {
    const isCorrect = q.correctOption === key;
    lines.push(
      `INSERT INTO public.options (question_id, option_key, option_text, is_correct) SELECT id, ${esc(key)}, ${esc(q.options[key])}, ${isCorrect} FROM public.questions WHERE code = ${esc(q.code)} ON CONFLICT (question_id, option_key) DO UPDATE SET option_text = EXCLUDED.option_text, is_correct = EXCLUDED.is_correct;`,
    );
  }
}

lines.push(
  `UPDATE public.exam_groups SET is_published = true, is_open = true WHERE code IN ('HG-FIG', 'HG-DAT', 'HG-TRM', 'HG-GEO');`,
);
lines.push('COMMIT;');

fs.writeFileSync('supabase/seed/history_geo_seed.sql', lines.join('\n'), 'utf8');
console.log(`HG_SEED_READY: ${HG_GROUPS.length} groups, ${questions.length} questions`);
