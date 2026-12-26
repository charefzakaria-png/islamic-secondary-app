import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { signSessionJwt, verifySessionJwt } from '../_shared/telegram.ts';

const HG_CATEGORY_GROUP_CODE: Record<string, string> = {
  figures: 'HG-FIG',
  dates: 'HG-DAT',
  terms: 'HG-TRM',
  geo_economy: 'HG-GEO',
};

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const session = await verifySessionJwt(req);
    const body = await req.json();
    const subject = body.subject === 'history_geo' ? 'history_geo' : 'islamic';
    const supabase = getSupabaseAdmin();

    let studentId = session.student_id;
    let refreshedToken: string | undefined;
    let studentRecord: Record<string, unknown> | null = null;

    if (!studentId && subject === 'history_geo') {
      const { data: existingStudent } = await supabase
        .from('students')
        .select('*')
        .eq('telegram_id', session.telegram_id)
        .maybeSingle();

      if (existingStudent) {
        studentRecord = existingStudent;
        studentId = existingStudent.id;
      } else {
        const fallbackName = String(body.suggestedName ?? '').trim();
        const fullName =
          fallbackName.length >= 2 ? fallbackName : `تلميذ تيليغرام (${session.telegram_id.slice(-4)})`;
        const { data: createdStudent, error: cErr } = await supabase
          .from('students')
          .insert({
            telegram_id: session.telegram_id,
            full_name: fullName,
            class_group: 'السنة الثالثة ثانوي',
            school: 'ثانوية الشهيد محمد الطاهر قدوري – عين التوتة',
          })
          .select('*')
          .single();
        if (cErr) throw cErr;
        studentRecord = createdStudent;
        studentId = createdStudent.id;
      }

      refreshedToken = await signSessionJwt({
        student_id: studentId,
        telegram_id: session.telegram_id,
        role: session.role,
      });
    }

    if (!studentId) {
      return jsonResponse({ status: 'error', message: 'يرجى إكمال بيانات التلميذ أولاً' }, 400);
    }

    let isCustom = Boolean(body.isCustom);
    let groupId: string | null = body.groupId ? String(body.groupId) : null;
    const selectedLessons: string[] = Array.isArray(body.selectedLessons)
      ? body.selectedLessons.map((l: unknown) => String(l).trim()).filter(Boolean)
      : [];

    let examTitle = '';
    let groupCode = 'CUSTOM';
    let durationMin = 20;
    let questionRows: any[] = [];
    const historyGeoCategory = body.historyGeoCategory ? String(body.historyGeoCategory) : '';

    if (subject === 'history_geo') {
      if (historyGeoCategory === 'comprehensive') {
        isCustom = true;
        groupId = null;
        groupCode = 'HG-COMP';
        durationMin = 25;
        examTitle = 'اختبار شامل عشوائي';

        const { data: hgGroups, error: gErr } = await supabase
          .from('exam_groups')
          .select('id, code')
          .eq('subject', 'history_geo')
          .eq('is_published', true);
        if (gErr) throw gErr;

        const groupIds = (hgGroups || []).map((g) => g.id);
        if (!groupIds.length) throw new Error('تحديات التاريخ والجغرافيا غير منشورة بعد');

        const { data: pool, error: pErr } = await supabase
          .from('questions')
          .select('id, code, group_id, lesson_name, question_type, question_text, difficulty')
          .eq('subject', 'history_geo')
          .in('group_id', groupIds)
          .eq('is_reviewed', true);
        if (pErr) throw pErr;

        const perGroup: any[] = [];
        for (const gid of groupIds) {
          const items = (pool || []).filter((q) => q.group_id === gid);
          perGroup.push(...shuffle(items).slice(0, 5));
        }
        questionRows = shuffle(perGroup).slice(0, 20);
        if (!questionRows.length) throw new Error('لا توجد أسئلة متاحة للاختبار الشامل');
      } else {
        const targetCode = HG_CATEGORY_GROUP_CODE[historyGeoCategory];
        if (!targetCode) throw new Error('فئة التحدي غير صالحة');

        const { data: group, error: gErr } = await supabase
          .from('exam_groups')
          .select('*')
          .eq('code', targetCode)
          .single();
        if (gErr || !group) throw new Error('تحدي التاريخ والجغرافيا غير موجود');

        isCustom = false;
        groupId = group.id;
        groupCode = group.code;
        examTitle = group.title;
        durationMin = group.duration_min;

        const { data: qs, error: qErr } = await supabase
          .from('questions')
          .select('id, code, lesson_name, question_type, question_text, difficulty')
          .eq('group_id', group.id)
          .eq('is_reviewed', true);
        if (qErr) throw qErr;
        if (!qs || qs.length < 20) throw new Error('بنك أسئلة هذا التحدي غير مكتمل');
        questionRows = shuffle(qs).slice(0, 20);
      }
    } else if (!isCustom) {
      if (!groupId) throw new Error('معرف المجموعة مطلوب');
      const { data: group, error: gErr } = await supabase
        .from('exam_groups')
        .select('*')
        .eq('id', groupId)
        .single();
      if (gErr || !group) throw new Error('المجموعة غير موجودة');

      if (session.role !== 'admin' && (!group.is_published || !group.is_open)) {
        throw new Error('هذا الاختبار غير متاح حاليًا');
      }

      examTitle = group.title;
      groupCode = group.code;
      durationMin = group.duration_min;

      const { data: qs, error: qErr } = await supabase
        .from('questions')
        .select('id, code, lesson_name, question_type, question_text, difficulty')
        .eq('group_id', group.id)
        .eq('is_reviewed', true)
        .order('code', { ascending: true });
      if (qErr) throw qErr;
      if (!qs || (session.role !== 'admin' && qs.length < 20)) {
        throw new Error('الاختبار لم يكتمل نصابه (20 سؤالًا) بعد');
      }
      questionRows = qs;
    } else {
      if (!selectedLessons.length) {
        throw new Error('يرجى تحديد درس واحد على الأقل للاختبار المخصص');
      }

      const { data: pubGroups } = await supabase
        .from('exam_groups')
        .select('id')
        .eq('subject', 'islamic')
        .eq('is_published', true);
      const allowedGroupIds = (pubGroups || []).map((g) => g.id);

      const { data: pool, error: pErr } = await supabase
        .from('questions')
        .select('id, code, lesson_name, question_type, question_text, difficulty')
        .in('group_id', allowedGroupIds)
        .in('lesson_name', selectedLessons)
        .eq('is_reviewed', true);
      if (pErr) throw pErr;
      if (!pool || !pool.length) {
        throw new Error('لا توجد أسئلة متاحة للدروس المحددة');
      }

      questionRows = shuffle(pool).slice(0, 20);
      examTitle = `اختبار مخصص (${selectedLessons.length === 1 ? 'درس واحد' : `${selectedLessons.length} دروس`})`;
    }

    const qIds = questionRows.map((q) => q.id);
    const { data: optionsData, error: oErr } = await supabase
      .from('student_options_public')
      .select('question_id, option_key, option_text')
      .in('question_id', qIds);
    if (oErr) throw oErr;

    const optionsMap: Record<string, Record<string, string>> = {};
    for (const opt of optionsData || []) {
      if (!optionsMap[opt.question_id]) optionsMap[opt.question_id] = {};
      optionsMap[opt.question_id][opt.option_key] = opt.option_text;
    }

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + durationMin * 60 * 1000);

    const { data: attempt, error: aErr } = await supabase
      .from('attempts')
      .insert({
        subject,
        student_id: studentId,
        group_id: groupId,
        exam_title: examTitle,
        is_custom: isCustom,
        selected_lessons: selectedLessons,
        question_ids: qIds,
        started_at: startedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
        status: 'in_progress',
      })
      .select('*')
      .single();
    if (aErr) throw aErr;

    return jsonResponse({
      status: 'ok',
      ...(refreshedToken ? { token: refreshedToken } : {}),
      ...(studentRecord ? { student: studentRecord } : {}),
      attempt: {
        id: attempt.id,
        subject,
        ...(historyGeoCategory ? { category: historyGeoCategory } : {}),
        feedbackMode: subject === 'history_geo' ? 'instant' : 'deferred',
        studentId: attempt.student_id,
        groupId: attempt.group_id,
        groupCode,
        examTitle,
        isCustom,
        selectedLessons,
        questionIds: qIds,
        startedAt: attempt.started_at,
        expiresAt: attempt.expires_at,
        durationMin,
        status: attempt.status,
        questions: questionRows.map((q) => ({
          id: q.id,
          code: q.code,
          subject,
          lessonName: q.lesson_name,
          questionType: q.question_type,
          questionText: q.question_text,
          difficulty: q.difficulty,
          options: optionsMap[q.id] || {},
        })),
      },
    });
  } catch (err) {
    return jsonResponse({ status: 'error', message: (err as Error).message }, 400);
  }
});
