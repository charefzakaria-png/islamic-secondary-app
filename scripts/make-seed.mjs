import fs from 'node:fs';
import { INITIAL_EXAM_GROUPS } from '../src/data/groups.ts';

const tmpDir = 'scripts/.tmp_q';
fs.mkdirSync(tmpDir, { recursive: true });
fs.copyFileSync('src/data/questions/helpers.ts', `${tmpDir}/helpers.ts`);

const files = fs.readdirSync('src/data/questions').filter(f => /^g\d/.test(f));
for (const f of files) {
  const code = fs.readFileSync(`src/data/questions/${f}`, 'utf8').replace(/from\s+['"]\.\/helpers['"]/g, "from './helpers.ts'");
  fs.writeFileSync(`${tmpDir}/${f}`, code, 'utf8');
}

const mods = await Promise.all(files.map(f => import(`../${tmpDir}/${f}`)));
const qs = mods.flatMap(m => Object.values(m).flat()).filter(x => x && x.code && x.options);

const qDollar = (v) => {
  const s = String(v ?? '');
  let tag = 'Q';
  while (s.includes(`$${tag}$`)) tag += 'X';
  return `$${tag}$${s}$${tag}$`;
};

const sql = ['BEGIN;'];

for (const x of INITIAL_EXAM_GROUPS) {
  sql.push(`INSERT INTO public.exam_groups(code,title,subtitle,description,category,difficulty,duration_min,sort_order,is_published,is_open)VALUES(${qDollar(x.code)},${qDollar(x.title)},${qDollar(x.subtitle)},${qDollar(x.description)},${qDollar(x.category)},${qDollar(x.difficulty)},${Number(x.durationMin || 20)},${Number(x.sortOrder || 1)},${x.isPublished !== false},${x.isOpen !== false})ON CONFLICT(code)DO UPDATE SET title=EXCLUDED.title,subtitle=EXCLUDED.subtitle,description=EXCLUDED.description,category=EXCLUDED.category,difficulty=EXCLUDED.difficulty,duration_min=EXCLUDED.duration_min,sort_order=EXCLUDED.sort_order,is_published=EXCLUDED.is_published,is_open=EXCLUDED.is_open;`);
  sql.push(`INSERT INTO public.exams(group_id,title,question_count,duration_min,passing_score,is_active)SELECT id,${qDollar(x.title)},${Number(x.questionCount || 20)},${Number(x.durationMin || 20)},10.00,true FROM public.exam_groups WHERE code=${qDollar(x.code)}ON CONFLICT(group_id,title)DO UPDATE SET question_count=EXCLUDED.question_count,duration_min=EXCLUDED.duration_min;`);
}

for (const q of qs) {
  sql.push(`INSERT INTO public.questions(code,group_id,lesson_name,question_type,question_text,difficulty,explanation,wrong_options_note,reference_source,page_number,is_reviewed)SELECT ${qDollar(q.code)},id,${qDollar(q.lessonName)},${qDollar(q.questionType || 'فهم واستيعاب')},${qDollar(q.questionText)},${qDollar(q.difficulty || 'متوسط')},${qDollar(q.explanation)},${qDollar(q.wrongOptionsNote || '')},${qDollar(q.referenceSource || '')},${qDollar(q.pageNumber || '')},true FROM public.exam_groups WHERE code=${qDollar(q.groupCode)}ON CONFLICT(code)DO UPDATE SET lesson_name=EXCLUDED.lesson_name,question_type=EXCLUDED.question_type,question_text=EXCLUDED.question_text,difficulty=EXCLUDED.difficulty,explanation=EXCLUDED.explanation,wrong_options_note=EXCLUDED.wrong_options_note,reference_source=EXCLUDED.reference_source,page_number=EXCLUDED.page_number;`);
  for (const k of ['A', 'B', 'C', 'D']) {
    sql.push(`INSERT INTO public.options(question_id,option_key,option_text,is_correct)SELECT id,$OPT$${k}$OPT$,${qDollar(q.options[k])},${q.correctOption === k}FROM public.questions WHERE code=${qDollar(q.code)}ON CONFLICT(question_id,option_key)DO UPDATE SET option_text=EXCLUDED.option_text,is_correct=EXCLUDED.is_correct;`);
  }
}

sql.push('COMMIT;');
fs.writeFileSync('supabase/seed/seed.sql', sql.join('\n'), 'utf8');
fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('SEED_READY:', INITIAL_EXAM_GROUPS.length, 'groups,', qs.length, 'questions');
