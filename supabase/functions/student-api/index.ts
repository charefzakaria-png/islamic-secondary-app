import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { signSessionJwt, verifySessionJwt } from '../_shared/telegram.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const session = await verifySessionJwt(req);
    const body = await req.json();
    const action = String(body.action ?? 'bootstrap');
    const supabase = getSupabaseAdmin();

    if (action === 'bootstrap') {
      const [
        { data: student },
        { data: groups },
        { data: qMeta },
        { data: results },
        { data: certificates },
        { data: leaderboard },
      ] = await Promise.all([
        session.student_id
          ? supabase.from('students').select('*').eq('id', session.student_id).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from('exam_groups')
          .select('*')
          .eq('is_published', true)
          .eq('subject', 'islamic')
          .order('sort_order', { ascending: true }),
        supabase
          .from('questions')
          .select('id, group_id, lesson_name, reference_source')
          .eq('is_reviewed', true)
          .eq('subject', 'islamic'),
        session.student_id
          ? supabase
              .from('results')
              .select('*, certificates(cert_code)')
              .eq('student_id', session.student_id)
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [] }),
        session.student_id
          ? supabase
              .from('certificates')
              .select('*, results(exam_title, score_20, percentage, created_at)')
              .eq('student_id', session.student_id)
              .order('issued_at', { ascending: false })
          : Promise.resolve({ data: [] }),
        supabase.from('leaderboard_best_scores').select('*').limit(50),
      ]);

      return jsonResponse({
        status: 'ok',
        role: session.role,
        student,
        groups: groups || [],
        questionMeta: qMeta || [],
        results: results || [],
        certificates: certificates || [],
        leaderboard: leaderboard || [],
      });
    }

    if (action === 'update_profile') {
      const fullName = String(body.fullName ?? '').trim();
      const classGroup = String(body.classGroup ?? '').trim();
      const school = String(body.school ?? 'ثانوية الشهيد محمد الطاهر قدوري').trim();
      if (fullName.length < 2) throw new Error('الاسم واللقب مطلوب');

      let studentRow;
      if (session.student_id) {
        const { data, error } = await supabase
          .from('students')
          .update({ full_name: fullName, class_group: classGroup, school })
          .eq('id', session.student_id)
          .select('*')
          .single();
        if (error) throw error;
        studentRow = data;
      } else {
        const { data, error } = await supabase
          .from('students')
          .upsert(
            { telegram_id: session.telegram_id, full_name: fullName, class_group: classGroup, school },
            { onConflict: 'telegram_id' },
          )
          .select('*')
          .single();
        if (error) throw error;
        studentRow = data;
      }

      const token = await signSessionJwt({
        student_id: studentRow.id,
        telegram_id: session.telegram_id,
        role: session.role,
      });

      return jsonResponse({ status: 'ok', student: studentRow, token });
    }

    if (action === 'attempt_review') {
      const attemptId = String(body.attemptId ?? '');
      if (!attemptId || !session.student_id) throw new Error('معرف المحاولة مطلوب');

      const { data: attempt, error: aErr } = await supabase
        .from('attempts')
        .select('*')
        .eq('id', attemptId)
        .eq('student_id', session.student_id)
        .single();
      if (aErr || !attempt || attempt.status === 'in_progress') {
        throw new Error('لا يمكن عرض التصحيح قبل إتمام الاختبار');
      }

      const [{ data: resultRow }, { data: answers }, { data: questions }, { data: options }, { data: cert }] =
        await Promise.all([
          supabase.from('results').select('*').eq('attempt_id', attemptId).single(),
          supabase.from('answers').select('*').eq('attempt_id', attemptId),
          supabase.from('questions').select('*').in('id', attempt.question_ids),
          supabase.from('options').select('*').in('question_id', attempt.question_ids),
          supabase.from('certificates').select('cert_code').eq('student_id', session.student_id),
        ]);

      return jsonResponse({
        status: 'ok',
        attempt,
        result: resultRow,
        answers: answers || [],
        questions: questions || [],
        options: options || [],
        certCount: cert?.length ?? 0,
      });
    }

    throw new Error('إجراء غير معروف');
  } catch (err) {
    return jsonResponse({ status: 'error', message: (err as Error).message }, 400);
  }
});
