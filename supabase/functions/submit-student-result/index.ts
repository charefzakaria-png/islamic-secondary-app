import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getSupabaseAdmin } from '../_shared/supabaseAdmin.ts';

const VALID_PLATFORMS = new Set(['telegram', 'android_apk', 'pwa', 'web']);
const VALID_EDITIONS = new Set(['v1_all', 'v2_islamic']);

const PLATFORM_ARABIC: Record<string, string> = {
  telegram: 'تيليغرام',
  android_apk: 'تطبيق أندرويد (APK)',
  pwa: 'تطبيق ويب (PWA)',
  web: 'متصفح الويب',
};

const EDITION_ARABIC: Record<string, string> = {
  v1_all: 'النسخة 1 (الشاملة)',
  v2_islamic: 'النسخة 2 (العلوم الإسلامية)',
};

async function notifyAdminPerfectScore(record: {
  student_name: string;
  telegram_username: string;
  class_group: string;
  lesson_or_challenge: string;
  correct_count: number;
  total_questions: number;
  app_edition: string;
  source_platform: string;
}): Promise<void> {
  const botToken = Deno.env.get('TELEGRAM_BOT_TOKEN') || '';
  const rawAdminIds = Deno.env.get('ADMIN_TELEGRAM_IDS') || '';
  if (!botToken || !rawAdminIds) return;

  const adminIds = rawAdminIds
    .split(',')
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id));
  if (adminIds.length === 0) return;

  const userTag = record.telegram_username ? ` (@${record.telegram_username})` : '';
  const classTag = record.class_group ? `\nالقسم/الولاية: ${record.class_group}` : '';
  const text =
    `🏆 علامة كاملة جديدة!\n` +
    `التلميذ: ${record.student_name}${userTag}${classTag}\n` +
    `التحدي: ${record.lesson_or_challenge}\n` +
    `النتيجة: ${record.correct_count}/${record.total_questions} (100%)\n` +
    `النسخة: ${EDITION_ARABIC[record.app_edition] || record.app_edition}\n` +
    `المصدر: ${PLATFORM_ARABIC[record.source_platform] || record.source_platform}`;

  await Promise.allSettled(
    adminIds.map((chatId) =>
      fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
      }),
    ),
  );
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const studentName = String(body.studentName ?? '').trim().slice(0, 120) || 'تلميذ البكالوريا';
    const telegramId = String(body.telegramId ?? '').trim().slice(0, 64);
    const telegramUsername = String(body.telegramUsername ?? '').replace(/^@/, '').trim().slice(0, 64);
    const classGroup = String(body.classGroup ?? '').trim().slice(0, 80);
    const subject = body.subject === 'history_geo' ? 'history_geo' : 'islamic';
    const lessonOrChallenge = String(body.lessonOrChallenge ?? '').trim().slice(0, 180);
    const groupCode = String(body.groupCode ?? '').trim().slice(0, 40);

    if (!lessonOrChallenge) {
      return jsonResponse({ status: 'error', message: 'اسم الدرس أو التحدي مطلوب' }, 400);
    }

    const totalQuestions = Math.max(1, Math.min(200, Math.round(Number(body.totalQuestions) || 1)));
    const correctCount = Math.max(0, Math.min(totalQuestions, Math.round(Number(body.correctCount) || 0)));
    const score20 = Number(((correctCount / totalQuestions) * 20).toFixed(2));
    const percentage = Math.round((correctCount / totalQuestions) * 100);
    const durationSec = Math.max(0, Math.min(7200, Math.round(Number(body.durationSec) || 0)));
    const isPerfectScore = correctCount === totalQuestions && totalQuestions > 0;

    const rawEdition = String(body.appEdition ?? 'v1_all').trim();
    const appEdition = VALID_EDITIONS.has(rawEdition) ? rawEdition : 'v1_all';

    const rawPlatform = String(body.sourcePlatform ?? '').trim();
    const sourcePlatform = VALID_PLATFORMS.has(rawPlatform)
      ? rawPlatform
      : body.source === 'telegram'
        ? 'telegram'
        : 'web';
    const source = sourcePlatform === 'telegram' ? 'telegram' : 'web';

    const submittedAt =
      typeof body.submittedAt === 'string' && !Number.isNaN(Date.parse(body.submittedAt))
        ? body.submittedAt
        : new Date().toISOString();

    const rawWrong = Array.isArray(body.wrongAnswers) ? body.wrongAnswers : [];
    const wrongAnswers = rawWrong.slice(0, 50).map((item: any) => ({
      questionCode: item?.questionCode ? String(item.questionCode).slice(0, 32) : undefined,
      questionText: String(item?.questionText ?? '').slice(0, 400),
      chosenText: String(item?.chosenText ?? '').slice(0, 260),
      correctText: String(item?.correctText ?? '').slice(0, 260),
      lessonName: item?.lessonName ? String(item.lessonName).slice(0, 140) : undefined,
      explanation: item?.explanation ? String(item.explanation).slice(0, 500) : undefined,
    }));

    const supabase = getSupabaseAdmin();
    const row = {
      student_name: studentName,
      telegram_id: telegramId,
      telegram_username: telegramUsername,
      class_group: classGroup,
      subject,
      lesson_or_challenge: lessonOrChallenge,
      group_code: groupCode,
      correct_count: correctCount,
      total_questions: totalQuestions,
      score_20: score20,
      percentage,
      duration_sec: durationSec,
      wrong_answers: wrongAnswers,
      is_perfect_score: isPerfectScore,
      source,
      app_edition: appEdition,
      source_platform: sourcePlatform,
      submitted_at: submittedAt,
    };

    const { data, error } = await supabase
      .from('student_submissions')
      .insert(row)
      .select('id')
      .single();

    if (error) throw error;

    if (isPerfectScore) {
      await notifyAdminPerfectScore(row).catch(() => {});
    }

    return jsonResponse({ status: 'ok', id: data.id });
  } catch (err) {
    return jsonResponse({ status: 'error', message: (err as Error).message }, 400);
  }
});
