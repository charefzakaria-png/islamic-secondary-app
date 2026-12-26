import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

const VISIT_DEDUP_WINDOW_MS = 10 * 60 * 1000;
const VALID_PLATFORMS = new Set(['telegram', 'android_apk', 'pwa', 'web']);
const VALID_EDITIONS = new Set(['v1_all', 'v2_islamic']);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const rawVisitorId = String(body.visitorId ?? '').trim().slice(0, 64);
    if (!rawVisitorId) {
      return jsonResponse({ status: 'error', message: 'معرّف الزائر مطلوب' }, 400);
    }

    const accountName =
      String(body.accountName ?? 'زائر عبر المتصفح').trim().slice(0, 120) || 'زائر عبر المتصفح';
    const studentName = String(body.studentName ?? '').trim().slice(0, 120);
    const classGroup = String(body.classGroup ?? '').trim().slice(0, 80);

    const rawEdition = String(body.appEdition ?? 'v1_all').trim();
    const appEdition = VALID_EDITIONS.has(rawEdition) ? rawEdition : 'v1_all';

    const rawPlatform = String(body.sourcePlatform ?? 'web').trim();
    const sourcePlatform = VALID_PLATFORMS.has(rawPlatform) ? rawPlatform : 'web';
    const source = sourcePlatform === 'telegram' ? 'telegram' : 'web';

    const supabase = getSupabaseAdmin();
    const nowIso = new Date().toISOString();
    const cutoffIso = new Date(Date.now() - VISIT_DEDUP_WINDOW_MS).toISOString();

    const { data: recentVisit } = await supabase
      .from('platform_visits')
      .select('id')
      .eq('telegram_id', rawVisitorId)
      .eq('app_edition', appEdition)
      .gte('visited_at', cutoffIso)
      .order('visited_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recentVisit?.id) {
      await supabase
        .from('platform_visits')
        .update({
          account_name: accountName,
          student_name: studentName,
          class_group: classGroup,
          source_platform: sourcePlatform,
          last_seen_at: nowIso,
        })
        .eq('id', recentVisit.id);
    } else {
      await supabase.from('platform_visits').insert({
        telegram_id: rawVisitorId,
        account_name: accountName,
        telegram_username: '',
        student_name: studentName,
        class_group: classGroup,
        source,
        app_edition: appEdition,
        source_platform: sourcePlatform,
        is_admin_visit: false,
        is_read: false,
        visited_at: nowIso,
        last_seen_at: nowIso,
      });
    }

    return jsonResponse({ status: 'ok' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: (err as Error).message }, 400);
  }
});
