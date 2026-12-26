import fs from 'node:fs';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';

const esc = (v) => `'${String(v ?? '').replace(/'/g, "''")}'`;

const toJs = (filePath) => {
  const raw = fs.readFileSync(filePath, 'utf8');
  const js = stripTypeScriptTypes(raw, { mode: 'strip' });
  return js
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(const|let|var|function)\s+/gm, '$1 ');
};

const sandbox = { console };
vm.createContext(sandbox);

vm.runInContext(toJs('src/data/groups.ts'), sandbox);
vm.runInContext(toJs('src/data/questions/helpers.ts'), sandbox);

const qFiles = fs.readdirSync('src/data/questions').filter((f) => /^g.*\.ts$/.test(f)).sort();
for (const f of qFiles) {
  vm.runInContext(toJs(`src/data/questions/${f}`), sandbox);
}

const groups = sandbox.INITIAL_EXAM_GROUPS || [];
const seen = new Set();
const questions = [];
for (const val of Object.values(sandbox)) {
  if (Array.isArray(val)) {
    for (const item of val) {
      if (item && typeof item === 'object' && item.code && item.questionText && item.options && !seen.has(item.code)) {
        seen.add(item.code);
        questions.push(item);
      }
    }
  }
}
questions.sort((a, b) => a.code.localeCompare(b.code));

const lines = ['BEGIN;'];

for (const g of groups) {
  lines.push(
    `INSERT INTO public.exam_groups (code, title, subtitle, description, category, difficulty, duration_min, sort_order, is_published, is_open) VALUES (${esc(g.code)}, ${esc(g.title)}, ${esc(g.subtitle)}, ${esc(g.description)}, ${esc(g.category || 'lesson')}, ${esc(g.difficulty || 'متوسط')}, ${Number(g.durationMin || 20)}, ${Number(g.sortOrder || 1)}, ${g.isPublished !== false}, ${g.isOpen !== false}) ON CONFLICT (code) DO UPDATE SET title = EXCLUDED.title, subtitle = EXCLUDED.subtitle, description = EXCLUDED.description, category = EXCLUDED.category, difficulty = EXCLUDED.difficulty, duration_min = EXCLUDED.duration_min, sort_order = EXCLUDED.sort_order, is_published = EXCLUDED.is_published, is_open = EXCLUDED.is_open;`
  );
  lines.push(
    `INSERT INTO public.exams (group_id, title, question_count, duration_min, passing_score, is_active) SELECT id, ${esc(g.title)}, ${Number(g.questionCount || 20)}, ${Number(g.durationMin || 20)}, 10.00, true FROM public.exam_groups WHERE code = ${esc(g.code)} ON CONFLICT (group_id, title) DO UPDATE SET question_count = EXCLUDED.question_count, duration_min = EXCLUDED.duration_min;`
  );
}

for (const q of questions) {
  lines.push(
    `INSERT INTO public.questions (code, group_id, lesson_name, question_type, question_text, difficulty, explanation, wrong_options_note, reference_source, page_number, is_reviewed) SELECT ${esc(q.code)}, id, ${esc(q.lessonName)}, ${esc(q.questionType || 'فهم واستيعاب')}, ${esc(q.questionText)}, ${esc(q.difficulty || 'متوسط')}, ${esc(q.explanation)}, ${esc(q.wrongOptionsNote || '')}, ${esc(q.referenceSource || '')}, ${esc(q.pageNumber || '')}, true FROM public.exam_groups WHERE code = ${esc(q.groupCode)} ON CONFLICT (code) DO UPDATE SET lesson_name = EXCLUDED.lesson_name, question_type = EXCLUDED.question_type, question_text = EXCLUDED.question_text, difficulty = EXCLUDED.difficulty, explanation = EXCLUDED.explanation, wrong_options_note = EXCLUDED.wrong_options_note, reference_source = EXCLUDED.reference_source, page_number = EXCLUDED.page_number;`
  );
  for (const key of ['A', 'B', 'C', 'D']) {
    const isCorrect = q.correctOption === key;
    lines.push(
      `INSERT INTO public.options (question_id, option_key, option_text, is_correct) SELECT id, ${esc(key)}, ${esc(q.options[key])}, ${isCorrect} FROM public.questions WHERE code = ${esc(q.code)} ON CONFLICT (question_id, option_key) DO UPDATE SET option_text = EXCLUDED.option_text, is_correct = EXCLUDED.is_correct;`
    );
  }
}

lines.push('COMMIT;');
fs.writeFileSync('supabase/seed/seed.sql', lines.join('\n'), 'utf8');
console.log(`SEED_READY: ${groups.length} groups, ${questions.length} questions`);
