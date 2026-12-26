import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = getSupabaseAdmin();
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const action = String(body.action ?? 'get_config');

    if (action === 'get_config') {
      const { data, error } = await supabase
        .from('app_config')
        .select(
          'config_key, bac_exam_date, bac_exam_label, latest_version, v1_latest_version, update_notes, apk_download_url, updated_at',
        )
        .eq('config_key', 'global')
        .maybeSingle();
      if (error) throw error;
      return jsonResponse({ status: 'ok', config: data });
    }

    if (action === 'get_encouragements') {
      const telegramId = String(body.telegramId ?? '').trim().slice(0, 64);
      const studentName = String(body.studentName ?? '').trim().slice(0, 120);

      if (!telegramId && studentName.length < 2) {
        return jsonResponse({ status: 'ok', encouragements: [] });
      }

      let query = supabase
        .from('student_submissions')
        .select(
          'id, student_name, lesson_or_challenge, subject, score_20, correct_count, total_questions, app_edition, source_platform, teacher_badge, teacher_encouragement, encouraged_at, submitted_at',
        )
        .not('encouraged_at', 'is', null)
        .order('encouraged_at', { ascending: false })
        .limit(20);

      if (telegramId && !telegramId.startsWith('demo-') && !telegramId.startsWith('web-')) {
        query = query.eq('telegram_id', telegramId);
      } else if (telegramId && studentName.length >= 2) {
        // يطابق معرّف الجهاز أو الاسم المسجل بدقة
        const safeName = studentName.replace(/[,()]/g, '');
        const safeId = telegramId.replace(/[,()]/g, '');
        query = query.or(`telegram_id.eq.${safeId},student_name.ilike.${safeName}`);
      } else if (telegramId) {
        query = query.eq('telegram_id', telegramId);
      } else {
        query = query.ilike('student_name', studentName);
      }

      const { data, error } = await query;
      if (error) throw error;
      return jsonResponse({ status: 'ok', encouragements: data || [] });
    }

    return jsonResponse({ status: 'error', message: 'إجراء غير معروف' }, 400);
  } catch (err) {
    return jsonResponse({ status: 'error', message: (err as Error).message }, 400);
  }
});
