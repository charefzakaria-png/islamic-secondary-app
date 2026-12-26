import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { verifySessionJwt } from '../_shared/telegram.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const session = await verifySessionJwt(req);
    if (session.role !== 'admin') {
      return jsonResponse({ status: 'error', message: 'صلاحيات الأستاذ مطلوبة' }, 403);
    }

    const body = await req.json();
    const action = String(body.action ?? '');
    const supabase = getSupabaseAdmin();

    if (action === 'dashboard') {
      const [
        { data: groups },
        { data: questions },
        { data: results },
        { data: students },
        { data: leaderboard },
        { data: visits },
      ] = await Promise.all([
        supabase.from('exam_groups').select('*').order('sort_order', { ascending: true }),
        supabase.from('questions').select('*, options(*)').order('code', { ascending: true }),
        supabase
          .from('results')
          .select('*, students(full_name, class_group, school), certificates(cert_code)')
          .order('created_at', { ascending: false }),
        supabase.from('students').select('*').order('created_at', { ascending: false }),
        supabase.from('leaderboard_best_scores').select('*').limit(50),
        supabase
          .from('platform_visits')
          .select('*')
          .order('visited_at', { ascending: false })
          .limit(200),
      ]);

      return jsonResponse({
        status: 'ok',
        groups,
        questions,
        results,
        students,
        leaderboard,
        visits: visits || [],
      });
    }

    if (action === 'mark_visits_read') {
      const visitId = body.visitId ? String(body.visitId) : null;
      const query = supabase.from('platform_visits').update({ is_read: true });
      const { error } = visitId
        ? await query.eq('id', visitId)
        : await query.eq('is_read', false);
      if (error) throw error;
      return jsonResponse({ status: 'ok' });
    }

    if (action === 'delete_visit') {
      const visitId = String(body.visitId ?? '').trim();
      if (!visitId) throw new Error('معرّف الزيارة مطلوب');
      const { error } = await supabase.from('platform_visits').delete().eq('id', visitId);
      if (error) throw error;
      return jsonResponse({ status: 'ok' });
    }

    if (action === 'save_group') {
      const g = body.group;
      const payload = {
        code: String(g.code).trim().toUpperCase(),
        subject: g.subject === 'history_geo' ? 'history_geo' : 'islamic',
        title: String(g.title).trim(),
        subtitle: String(g.subtitle ?? '').trim(),
        description: String(g.description ?? '').trim(),
        category: g.category || 'lesson',
        difficulty: g.difficulty || 'متوسط',
        duration_min: Number(g.durationMin || 20),
        sort_order: Number(g.sortOrder || 99),
      };

      if (g.id) {
        const { data, error } = await supabase.from('exam_groups').update(payload).eq('id', g.id).select('*').single();
        if (error) throw error;
        return jsonResponse({ status: 'ok', group: data });
      } else {
        const { data, error } = await supabase
          .from('exam_groups')
          .insert({ ...payload, is_published: false, is_open: true })
          .select('*')
          .single();
        if (error) throw error;
        return jsonResponse({ status: 'ok', group: data });
      }
    }

    if (action === 'toggle_group') {
      const field = body.field === 'is_published' ? 'is_published' : 'is_open';
      const value = Boolean(body.value);
      const { data, error } = await supabase
        .from('exam_groups')
        .update({ [field]: value })
        .eq('id', body.groupId)
        .select('*')
        .single();
      if (error) throw error;
      return jsonResponse({ status: 'ok', group: data });
    }

    if (action === 'save_question') {
      const q = body.question;
      const qPayload = {
        code: String(q.code || `Q-${Date.now()}`).trim(),
        subject: q.subject === 'history_geo' ? 'history_geo' : 'islamic',
        group_id: q.groupId,
        lesson_name: String(q.lessonName).trim(),
        question_type: q.questionType || 'فهم واستيعاب',
        question_text: String(q.questionText).trim(),
        difficulty: q.difficulty || 'متوسط',
        explanation: String(q.explanation).trim(),
        wrong_options_note: String(q.wrongOptionsNote ?? '').trim(),
        reference_source: String(q.referenceSource ?? '').trim(),
        page_number: String(q.pageNumber ?? '').trim(),
        is_reviewed: Boolean(q.isReviewed ?? true),
      };

      let savedQ;
      if (q.id) {
        const { data, error } = await supabase.from('questions').update(qPayload).eq('id', q.id).select('*').single();
        if (error) throw error;
        savedQ = data;
      } else {
        const { data, error } = await supabase.from('questions').insert(qPayload).select('*').single();
        if (error) throw error;
        savedQ = data;
      }

      const opts = (['A', 'B', 'C', 'D'] as const).map((k) => ({
        question_id: savedQ.id,
        option_key: k,
        option_text: String(q.options[k] ?? '').trim(),
        is_correct: q.correctOption === k,
      }));

      const { error: oErr } = await supabase.from('options').upsert(opts, { onConflict: 'question_id,option_key' });
      if (oErr) throw oErr;

      return jsonResponse({ status: 'ok', question: savedQ });
    }

    if (action === 'delete_question') {
      const { error } = await supabase.from('questions').delete().eq('id', body.questionId);
      if (error) throw error;
      return jsonResponse({ status: 'ok' });
    }

    if (action === 'list_curriculum_overrides') {
      const { data, error } = await supabase
        .from('curriculum_overrides')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return jsonResponse({ status: 'ok', overrides: data || [] });
    }

    if (action === 'upsert_curriculum_lesson') {
      const level = Number(body.level);
      const lessonId = Number(body.lessonId);
      if (![1, 2, 3].includes(level) || !Number.isFinite(lessonId) || lessonId < 1) {
        throw new Error('بيانات المستوى أو رقم الدرس غير صالحة');
      }
      const { data, error } = await supabase
        .from('curriculum_overrides')
        .upsert(
          {
            level,
            lesson_id: lessonId,
            action: 'upsert',
            payload: body.payload || {},
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'level,lesson_id' },
        )
        .select('*')
        .single();
      if (error) throw error;
      return jsonResponse({ status: 'ok', override: data });
    }

    if (action === 'delete_curriculum_lesson') {
      const level = Number(body.level);
      const lessonId = Number(body.lessonId);
      if (![1, 2, 3].includes(level) || !Number.isFinite(lessonId) || lessonId < 1) {
        throw new Error('بيانات المستوى أو رقم الدرس غير صالحة');
      }
      const { error } = await supabase
        .from('curriculum_overrides')
        .upsert(
          {
            level,
            lesson_id: lessonId,
            action: 'delete',
            payload: {},
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'level,lesson_id' },
        );
      if (error) throw error;
      return jsonResponse({ status: 'ok' });
    }

    if (action === 'reset_curriculum_lesson') {
      const level = Number(body.level);
      const lessonId = Number(body.lessonId);
      const { error } = await supabase
        .from('curriculum_overrides')
        .delete()
        .eq('level', level)
        .eq('lesson_id', lessonId);
      if (error) throw error;
      return jsonResponse({ status: 'ok' });
    }

    if (action === 'upload_mindmap_image') {
      const level = Number(body.level);
      const lessonId = Number(body.lessonId);
      const dataUrl = String(body.dataUrl || '');
      const contentType = String(body.contentType || 'image/webp');
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        throw new Error('صيغة الصورة غير صالحة للرفع');
      }
      const binaryStr = atob(match[2]);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i += 1) {
        bytes[i] = binaryStr.charCodeAt(i);
      }
      const ext = contentType.includes('png')
        ? 'png'
        : contentType.includes('jpeg') || contentType.includes('jpg')
          ? 'jpg'
          : 'webp';
      const storagePath = `l${level}/lesson_${lessonId}_${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('islamic-mindmaps')
        .upload(storagePath, bytes, { contentType, upsert: true });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage
        .from('islamic-mindmaps')
        .getPublicUrl(storagePath);
      return jsonResponse({ status: 'ok', publicUrl: pub.publicUrl });
    }

    if (action === 'list_submissions') {
      const { data, error } = await supabase
        .from('student_submissions')
        .select('*')
        .order('submitted_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return jsonResponse({ status: 'ok', submissions: data || [] });
    }

    if (action === 'encourage_submission') {
      const submissionId = String(body.submissionId ?? '').trim();
      const teacherBadge = String(body.teacherBadge ?? '').trim().slice(0, 80);
      const teacherEncouragement = String(body.teacherEncouragement ?? '').trim().slice(0, 500);
      if (!submissionId) throw new Error('معرّف المشاركة مطلوب');
      if (!teacherBadge && !teacherEncouragement) {
        throw new Error('يرجى اختيار وسام أو كتابة رسالة تشجيعية');
      }

      const nowIso = new Date().toISOString();
      const { data: updated, error } = await supabase
        .from('student_submissions')
        .update({
          teacher_badge: teacherBadge,
          teacher_encouragement: teacherEncouragement,
          encouraged_at: nowIso,
        })
        .eq('id', submissionId)
        .select('*')
        .single();
      if (error) throw error;

      // إرسال رسالة تهنئة فورية للتلميذ عبر بوت تيليغرام إن كان مسجلاً بمعرّف تيليغرام رقمي
      const botToken = (Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '').trim();
      const tgId = String(updated?.telegram_id ?? '').trim();
      if (botToken && /^\d+$/.test(tgId)) {
        const msg =
          `🏅 رسالة تشجيع خاصة من الأستاذ شارف زكرياء!\n\n` +
          `التلميذ(ة): ${updated.student_name}\n` +
          `التحدي: ${updated.lesson_or_challenge} (${updated.score_20}/20)\n` +
          (teacherBadge ? `الوسام: ${teacherBadge}\n` : '') +
          (teacherEncouragement ? `كلمة الأستاذ: «${teacherEncouragement}»` : '');
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: tgId, text: msg }),
        }).catch(() => {});
      }

      return jsonResponse({ status: 'ok', submission: updated });
    }

    if (action === 'get_app_config') {
      const { data, error } = await supabase
        .from('app_config')
        .select('*')
        .eq('config_key', 'global')
        .maybeSingle();
      if (error) throw error;
      return jsonResponse({ status: 'ok', config: data });
    }

    if (action === 'update_app_config') {
      const cfg = body.config || {};
      const payload: Record<string, unknown> = {
        config_key: 'global',
        updated_at: new Date().toISOString(),
      };
      if (typeof cfg.bacExamDate === 'string' && !Number.isNaN(Date.parse(cfg.bacExamDate))) {
        payload.bac_exam_date = cfg.bacExamDate;
      }
      if (typeof cfg.bacExamLabel === 'string' && cfg.bacExamLabel.trim()) {
        payload.bac_exam_label = cfg.bacExamLabel.trim().slice(0, 140);
      }
      if (typeof cfg.latestVersion === 'string' && cfg.latestVersion.trim()) {
        payload.latest_version = cfg.latestVersion.trim().slice(0, 32);
      }
      if (typeof cfg.v1LatestVersion === 'string' && cfg.v1LatestVersion.trim()) {
        payload.v1_latest_version = cfg.v1LatestVersion.trim().slice(0, 32);
      }
      if (typeof cfg.updateNotes === 'string') {
        payload.update_notes = cfg.updateNotes.trim().slice(0, 400);
      }
      if (typeof cfg.apkDownloadUrl === 'string' && cfg.apkDownloadUrl.trim()) {
        payload.apk_download_url = cfg.apkDownloadUrl.trim().slice(0, 500);
      }

      const { data, error } = await supabase
        .from('app_config')
        .upsert(payload, { onConflict: 'config_key' })
        .select('*')
        .single();
      if (error) throw error;
      return jsonResponse({ status: 'ok', config: data });
    }

    if (action === 'delete_submission') {
      const submissionId = String(body.submissionId ?? '').trim();
      if (!submissionId) throw new Error('معرّف المشاركة مطلوب');
      const { error } = await supabase
        .from('student_submissions')
        .delete()
        .eq('id', submissionId);
      if (error) throw error;
      return jsonResponse({ status: 'ok' });
    }

    if (action === 'list_reels_overrides') {
      const { data, error } = await supabase
        .from('reels_cards')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('updated_at', { ascending: false });
      if (error) throw error;
      return jsonResponse({ status: 'ok', reels: data || [] });
    }

    if (action === 'upsert_reel_card') {
      const r = body.reel || {};
      const id = String(r.id ?? '').trim();
      const title = String(r.title ?? '').trim();
      const content = String(r.content ?? '').trim();
      const unit = String(r.unit ?? '').trim();
      if (!id || !title || !content || !unit) {
        throw new Error('بيانات بطاقة الريلز غير مكتملة');
      }
      const { data, error } = await supabase
        .from('reels_cards')
        .upsert(
          {
            id,
            subject: r.subject === 'history_geo' ? 'history_geo' : 'islamic',
            unit,
            tag: String(r.tag ?? 'مفتاح حفظ').trim(),
            title,
            content,
            evidence: String(r.evidence ?? '').trim(),
            tip: String(r.tip ?? '').trim(),
            is_active: r.isActive !== false,
            is_deleted: Boolean(r.isDeleted),
            sort_order: Number.isFinite(Number(r.sortOrder)) ? Number(r.sortOrder) : 500,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' },
        )
        .select('*')
        .single();
      if (error) throw error;
      return jsonResponse({ status: 'ok', reel: data });
    }

    if (action === 'delete_reel_card') {
      const reelId = String(body.reelId ?? '').trim();
      if (!reelId) throw new Error('معرّف بطاقة الريلز مطلوب');
      if (body.isCustom) {
        const { error } = await supabase.from('reels_cards').delete().eq('id', reelId);
        if (error) throw error;
      } else {
        const r = body.reel || {};
        const { error } = await supabase
          .from('reels_cards')
          .upsert(
            {
              id: reelId,
              subject: 'islamic',
              unit: String(r.unit ?? 'العلوم الإسلامية'),
              tag: String(r.tag ?? 'مفتاح حفظ'),
              title: String(r.title ?? 'بطاقة محذوفة'),
              content: String(r.content ?? 'محذوفة من لوحة الأستاذ'),
              evidence: String(r.evidence ?? ''),
              tip: String(r.tip ?? ''),
              is_active: false,
              is_deleted: true,
              sort_order: Number(r.sortOrder ?? 500),
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'id' },
          );
        if (error) throw error;
      }
      return jsonResponse({ status: 'ok' });
    }

    throw new Error('إجراء إداري غير معروف');
  } catch (err) {
    return jsonResponse({ status: 'error', message: (err as Error).message }, 400);
  }
});
