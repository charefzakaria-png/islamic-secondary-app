import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { verifySessionJwt } from '../_shared/telegram.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const session = await verifySessionJwt(req);
    const body = await req.json();
    const attemptId = String(body.attemptId ?? '');
    const questionId = String(body.questionId ?? '');
    const selectedOption = String(body.selectedOption ?? '').toUpperCase();

    if (!attemptId || !questionId || !['A', 'B', 'C', 'D'].includes(selectedOption)) {
      throw new Error('بيانات الحفظ التلقائي غير مكتملة');
    }

    const supabase = getSupabaseAdmin();
    const { data: attempt, error: aErr } = await supabase
      .from('attempts')
      .select('*')
      .eq('id', attemptId)
      .eq('student_id', session.student_id)
      .single();
    if (aErr || !attempt) throw new Error('المحاولة غير موجودة');
    if (attempt.status !== 'in_progress') {
      throw new Error('تم إغلاق هذه المحاولة مسبقًا');
    }

    const now = Date.now();
    const expiresMs = new Date(attempt.expires_at).getTime() + 15_000;
    if (now > expiresMs) {
      throw new Error('انتهى الوقت المحدد للمحاولة على الخادم');
    }

    if (!attempt.question_ids.includes(questionId)) {
      throw new Error('السؤال لا ينتمي لهذه المحاولة');
    }

    if (attempt.subject === 'history_geo') {
      const { data: existingAns } = await supabase
        .from('answers')
        .select('selected_option')
        .eq('attempt_id', attemptId)
        .eq('question_id', questionId)
        .maybeSingle();

      const chosen = existingAns?.selected_option || selectedOption;

      const [{ data: qRow }, { data: opts }] = await Promise.all([
        supabase
          .from('questions')
          .select('explanation, wrong_options_note, reference_source, page_number')
          .eq('id', questionId)
          .single(),
        supabase
          .from('options')
          .select('option_key, is_correct')
          .eq('question_id', questionId),
      ]);

      const correctOpt = (opts || []).find((o) => o.is_correct)?.option_key || 'A';
      const isCorrect = chosen === correctOpt;

      if (!existingAns) {
        const { error: iErr } = await supabase.from('answers').insert({
          attempt_id: attemptId,
          question_id: questionId,
          selected_option: chosen,
          is_correct: isCorrect,
          answered_at: new Date().toISOString(),
        });
        if (iErr) throw iErr;
      }

      return jsonResponse({
        status: 'ok',
        savedAt: new Date().toISOString(),
        feedback: body.includeFeedback
          ? {
              questionId,
              chosenOption: chosen,
              correctOption: correctOpt,
              isCorrect,
              explanation: qRow?.explanation || '',
              wrongOptionsNote: qRow?.wrong_options_note || '',
              referenceSource: qRow?.reference_source || '',
              pageNumber: qRow?.page_number || '',
            }
          : undefined,
      });
    }

    const { error: uErr } = await supabase.from('answers').upsert(
      {
        attempt_id: attemptId,
        question_id: questionId,
        selected_option: selectedOption,
        answered_at: new Date().toISOString(),
      },
      { onConflict: 'attempt_id,question_id' },
    );
    if (uErr) throw uErr;

    return jsonResponse({ status: 'ok', savedAt: new Date().toISOString() });
  } catch (err) {
    return jsonResponse({ status: 'error', message: (err as Error).message }, 400);
  }
});
