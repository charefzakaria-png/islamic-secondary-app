import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';
import { signSessionJwt, verifyTelegramInitData } from '../_shared/telegram.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    // تسجيل دخول الأستاذ المشرف عبر الرمز السري المحفوظ بأمان في جدول admin_secrets (مغلق عبر RLS)
    if (body.action === 'admin_passcode_login') {
      const code = String(body.passcode ?? '').trim();
      if (!code) {
        return jsonResponse({ status: 'error', message: 'يرجى إدخال الرمز السري' }, 401);
      }

      const supabaseAdmin = getSupabaseAdmin();
      const { data: secretRow } = await supabaseAdmin
        .from('admin_secrets')
        .select('value')
        .eq('key', 'admin_pin')
        .maybeSingle();

      const expected = String(
        secretRow?.value || Deno.env.get('ADMIN_PASSCODE') || '',
      ).trim();

      if (!expected || code !== expected) {
        return jsonResponse({ status: 'error', message: 'الرمز السري غير صحيح' }, 401);
      }

      const token = await signSessionJwt({
        student_id: '',
        telegram_id: 'admin-charef',
        role: 'admin',
      });
      return jsonResponse({
        status: 'ok',
        token,
        role: 'admin',
      });
    }

    const initData = String(body.initData ?? '');
    const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '';
    const tgUser = await verifyTelegramInitData(initData, botToken);

    const supabase = getSupabaseAdmin();

    // التحقق أولاً من جدول admin_users (أو قائمة ADMIN_TELEGRAM_IDS في البيئة)
    const { data: adminRow } = await supabase
      .from('admin_users')
      .select('id, full_name, role, is_active')
      .eq('telegram_id', tgUser.id)
      .eq('is_active', true)
      .maybeSingle();

    const envAdminIds = (Deno.env.get('ADMIN_TELEGRAM_IDS') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const isAdmin = Boolean(adminRow) || envAdminIds.includes(tgUser.id);

    // جلب أو تحديث ملف التلميذ إن طُلِب التسجيل
    let { data: student } = await supabase
      .from('students')
      .select('*')
      .eq('telegram_id', tgUser.id)
      .maybeSingle();

    if (body.profile && body.profile.fullName) {
      const fullName = String(body.profile.fullName).trim();
      const classGroup = String(body.profile.classGroup || '3 علوم تجريبية 1').trim();
      const school = String(body.profile.school || 'ثانوية الشهيد محمد الطاهر قدوري').trim();

      if (student) {
        const { data: updated, error: upErr } = await supabase
          .from('students')
          .update({ full_name: fullName, class_group: classGroup, school })
          .eq('id', student.id)
          .select('*')
          .single();
        if (upErr) throw upErr;
        student = updated;
      } else {
        const { data: inserted, error: inErr } = await supabase
          .from('students')
          .insert({
            telegram_id: tgUser.id,
            full_name: fullName,
            class_group: classGroup,
            school,
          })
          .select('*')
          .single();
        if (inErr) throw inErr;
        student = inserted;
      }
    } else if (!student && isAdmin) {
      const { data: createdAdminStudent } = await supabase
        .from('students')
        .insert({
          telegram_id: tgUser.id,
          full_name: adminRow?.full_name || 'الأستاذ شارف زكرياء',
          class_group: 'إشراف تربوي',
          school: 'ثانوية الشهيد محمد الطاهر قدوري',
        })
        .select('*')
        .single();
      student = createdAdminStudent;
    }

    const token = await signSessionJwt({
      student_id: student?.id ?? '',
      telegram_id: tgUser.id,
      role: isAdmin ? 'admin' : 'student',
    });

    // تسجيل زيارة الحساب تلقائياً لإشعارات لوحة تحكم الأستاذ (بشكل آمن لا يعطّل الدخول)
    let unreadVisitsCount = 0;
    try {
      const displayName =
        [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ').trim() ||
        (tgUser.username ? `@${tgUser.username}` : '') ||
        student?.full_name ||
        `مستخدم تيليغرام #${tgUser.id}`;
      const usernameClean = (tgUser.username ?? '').replace(/^@/, '').trim();
      const nowIso = new Date().toISOString();
      const cutoffIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();

      const { data: recentVisit } = await supabase
        .from('platform_visits')
        .select('id')
        .eq('telegram_id', tgUser.id)
        .gte('visited_at', cutoffIso)
        .order('visited_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const rawEdition = String(body.appEdition ?? 'v1_all').trim();
      const appEdition = rawEdition === 'v2_islamic' ? 'v2_islamic' : 'v1_all';
      const rawPlatform = String(body.sourcePlatform ?? 'telegram').trim();
      const sourcePlatform = ['telegram', 'android_apk', 'pwa', 'web'].includes(rawPlatform)
        ? rawPlatform
        : 'telegram';

      if (recentVisit?.id) {
        await supabase
          .from('platform_visits')
          .update({
            account_name: displayName,
            telegram_username: usernameClean,
            student_name: student?.full_name ?? '',
            class_group: student?.class_group ?? '',
            app_edition: appEdition,
            source_platform: sourcePlatform,
            is_admin_visit: isAdmin,
            last_seen_at: nowIso,
          })
          .eq('id', recentVisit.id);
      } else {
        await supabase.from('platform_visits').insert({
          telegram_id: tgUser.id,
          account_name: displayName,
          telegram_username: usernameClean,
          student_name: student?.full_name ?? '',
          class_group: student?.class_group ?? '',
          source: 'telegram',
          app_edition: appEdition,
          source_platform: sourcePlatform,
          is_admin_visit: isAdmin,
          is_read: isAdmin,
          visited_at: nowIso,
          last_seen_at: nowIso,
        });
      }

      if (isAdmin) {
        const { count } = await supabase
          .from('platform_visits')
          .select('id', { count: 'exact', head: true })
          .eq('is_read', false)
          .eq('is_admin_visit', false);
        unreadVisitsCount = count ?? 0;
      }
    } catch {
      // لا نوقف مصادقة التلميذ أو الأستاذ إن لم يكن جدول الزيارات جاهزاً بعد
    }

    return jsonResponse({
      status: 'ok',
      token,
      role: isAdmin ? 'admin' : 'student',
      ...(isAdmin ? { unreadVisitsCount } : {}),
      telegramUser: {
        id: tgUser.id,
        suggestedName: [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' '),
        username: tgUser.username ?? '',
      },
      student,
    });
  } catch (err) {
    return jsonResponse({ status: 'error', message: (err as Error).message }, 401);
  }
});
