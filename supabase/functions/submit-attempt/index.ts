import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { notifyAdminsResult, verifySessionJwt } from '../_shared/telegram.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const session = await verifySessionJwt(req);
    const body = await req.json();
    const attemptId = String(body.attemptId ?? '');
    const clientAnswers = (body.answers ?? {}) as Record<string, string>;
    if (!attemptId) throw new Error('معرف المحاولة مطلوب');

    const supabase = getSupabaseAdmin();
    const { data: attempt, error: aErr } = await supabase
      .from('attempts')
      .select('*')
      .eq('id', attemptId)
      .eq('student_id', session.student_id)
      .single();
    if (aErr || !attempt) throw new Error('المحاولة غير موجودة');

    const subject = attempt.subject === 'history_geo' ? 'history_geo' : 'islamic';

    // منع تكرار التسليم: إذا كانت مسلّمة أعد النتيجة الموجودة
    if (attempt.status !== 'in_progress') {
      const { data: existingResult } = await supabase
        .from('results')
        .select('*, certificates(cert_code)')
        .eq('attempt_id', attemptId)
        .single();
      return jsonResponse({ status: 'ok', alreadySubmitted: true, result: existingResult });
    }

    const now = new Date();
    const expiresMs = new Date(attempt.expires_at).getTime();
    const isExpired = now.getTime() > expiresMs + 15_000;
    const durationSec = Math.max(
      1,
      Math.min(
        Math.round((now.getTime() - new Date(attempt.started_at).getTime()) / 1000),
        Math.round((expiresMs - new Date(attempt.started_at).getTime()) / 1000),
      ),
    );

    // دمج الإجابات المحفوظة مسبقًا على الخادم مع الإجابات المرسلة عند التسليم إذا لم ينتهِ الوقت
    const { data: savedRows } = await supabase
      .from('answers')
      .select('question_id, selected_option')
      .eq('attempt_id', attemptId);

    const mergedAnswers: Record<string, string> = {};
    for (const r of savedRows || []) {
      if (r.selected_option) mergedAnswers[r.question_id] = r.selected_option;
    }
    if (!isExpired) {
      for (const [qId, opt] of Object.entries(clientAnswers)) {
        const up = String(opt).toUpperCase();
        if (
          attempt.question_ids.includes(qId) &&
          ['A', 'B', 'C', 'D'].includes(up) &&
          !(subject === 'history_geo' && mergedAnswers[qId])
        ) {
          mergedAnswers[qId] = up;
        }
      }
    }

    // جلب الأسئلة والخيارات الصحيحة على الخادم فقط
    const { data: questions, error: qErr } = await supabase
      .from('questions')
      .select('*')
      .in('id', attempt.question_ids);
    if (qErr || !questions) throw new Error('تعذر جلب الأسئلة للتصحيح');

    const { data: options, error: oErr } = await supabase
      .from('options')
      .select('*')
      .in('question_id', attempt.question_ids);
    if (oErr || !options) throw new Error('تعذر جلب الخيارات للتصحيح');

    const qMap = new Map(questions.map((q) => [q.id, q]));
    const optMap: Record<string, { texts: Record<string, string>; correct: string }> = {};
    for (const o of options) {
      if (!optMap[o.question_id]) optMap[o.question_id] = { texts: {}, correct: 'A' };
      optMap[o.question_id].texts[o.option_key] = o.option_text;
      if (o.is_correct) optMap[o.question_id].correct = o.option_key;
    }

    let correctCount = 0;
    const lessonBuckets: Record<string, { total: number; correct: number }> = {};
    const answerUpserts: any[] = [];
    const review: any[] = [];

    for (const qId of attempt.question_ids) {
      const q = qMap.get(qId);
      const o = optMap[qId];
      if (!q || !o) continue;
      const chosen = mergedAnswers[qId] ?? null;
      const isCorrect = chosen !== null && chosen === o.correct;
      if (isCorrect) correctCount++;

      if (!lessonBuckets[q.lesson_name]) lessonBuckets[q.lesson_name] = { total: 0, correct: 0 };
      lessonBuckets[q.lesson_name].total++;
      if (isCorrect) lessonBuckets[q.lesson_name].correct++;

      answerUpserts.push({
        attempt_id: attemptId,
        question_id: qId,
        selected_option: chosen,
        is_correct: isCorrect,
        answered_at: now.toISOString(),
      });

      review.push({
        questionId: qId,
        code: q.code,
        lessonName: q.lesson_name,
        questionType: q.question_type,
        questionText: q.question_text,
        options: o.texts,
        chosenOption: chosen,
        correctOption: o.correct,
        isCorrect,
        explanation: q.explanation,
        wrongOptionsNote: q.wrong_options_note,
        referenceSource: q.reference_source,
        pageNumber: q.page_number,
      });
    }

    if (answerUpserts.length) {
      await supabase.from('answers').upsert(answerUpserts, { onConflict: 'attempt_id,question_id' });
    }

    const totalQ = attempt.question_ids.length || 20;
    const score20 = Math.round(((correctCount / totalQ) * 20) * 100) / 100;
    const percentage = Math.round((correctCount / totalQ) * 100);

    const weakLessons: any[] = [];
    const strongLessons: any[] = [];
    for (const [lesson, st] of Object.entries(lessonBuckets)) {
      const pct = Math.round((st.correct / st.total) * 100);
      const item = { lesson, total: st.total, correct: st.correct, percent: pct };
      if (pct < 60) weakLessons.push(item);
      else if (pct >= 75) strongLessons.push(item);
    }

    await supabase
      .from('attempts')
      .update({
        status: isExpired ? 'expired' : 'submitted',
        submitted_at: now.toISOString(),
      })
      .eq('id', attemptId);

    const { data: resultRow, error: rErr } = await supabase
      .from('results')
      .insert({
        subject,
        attempt_id: attemptId,
        student_id: session.student_id,
        group_id: attempt.group_id,
        exam_title: attempt.exam_title,
        score_20: score20,
        correct_count: correctCount,
        wrong_count: totalQ - correctCount,
        total_questions: totalQ,
        percentage,
        duration_sec: durationSec,
        weak_lessons: weakLessons,
      })
      .select('*')
      .single();
    if (rErr) throw rErr;

    const certPrefix = subject === 'history_geo' ? 'HG' : 'CERT';
    const certCode = `${certPrefix}-2027-${now.toISOString().slice(5, 10).replace('-', '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const { data: certRow, error: cErr } = await supabase
      .from('certificates')
      .insert({
        subject,
        cert_code: certCode,
        result_id: resultRow.id,
        student_id: session.student_id,
      })
      .select('*')
      .single();
    if (cErr) throw cErr;

    const { data: studentRow } = await supabase
      .from('students')
      .select('full_name, class_group, school, telegram_id')
      .eq('id', session.student_id)
      .maybeSingle();

    await notifyAdminsResult({
      subject,
      studentName: studentRow?.full_name || 'تلميذ المنصة',
      classGroup: studentRow?.class_group || '3 ثانوي',
      school: studentRow?.school || 'ثانوية الشهيد محمد الطاهر قدوري',
      telegramId: studentRow?.telegram_id || session.telegram_id,
      examTitle: attempt.exam_title,
      score20,
      correctCount,
      wrongCount: totalQ - correctCount,
      totalQuestions: totalQ,
      percentage,
      durationSec,
      certCode: certRow.cert_code,
      weakLessons,
    });

    return jsonResponse({
      status: 'ok',
      result: {
        ...resultRow,
        subject,
        studentName: studentRow?.full_name || '',
        studentClass: studentRow?.class_group || '',
        studentSchool: studentRow?.school || '',
        certCode: certRow.cert_code,
        strongLessons,
        weakLessons,
        review,
      },
    });
  } catch (err) {
    return jsonResponse({ status: 'error', message: (err as Error).message }, 400);
  }
});
