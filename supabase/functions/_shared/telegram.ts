const encoder = new TextEncoder();

export interface VerifiedTelegramUser {
  id: string;
  first_name?: string;
  last_name?: string;
  username?: string;
  auth_date: number;
}

export interface SessionPayload {
  student_id: string;
  telegram_id: string;
  role: 'student' | 'admin';
  exp: number;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toBase64Url(bytes: Uint8Array): string {
  let str = '';
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacSha256(keyBytes: Uint8Array, message: string): Promise<ArrayBuffer> {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return await crypto.subtle.sign('HMAC', key, encoder.encode(message));
}

/**
 * التحقق التشفيري الرسمي من Telegram WebApp initData وفق توثيق Telegram:
 * secret_key = HMAC-SHA256("WebAppData", bot_token)
 * signature  = HMAC-SHA256(secret_key, data_check_string)
 */
export async function verifyTelegramInitData(
  initData: string,
  botToken: string,
  maxAgeSec = 86400,
): Promise<VerifiedTelegramUser> {
  if (!initData || !botToken) {
    throw new Error('بيانات المصادقة غير مكتملة');
  }

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) {
    throw new Error('التوقيع الرقمي لتيليغرام مفقود');
  }

  const authDate = Number(params.get('auth_date') || '0');
  const nowSec = Math.floor(Date.now() / 1000);
  if (!authDate || nowSec - authDate > maxAgeSec) {
    throw new Error('انتهت صلاحية جلسة تيليغرام، أعد فتح المنصة من البوت');
  }

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== 'hash') pairs.push(`${key}=${value}`);
  });
  pairs.sort();
  const dataCheckString = pairs.join('\n');

  const secretKey = await hmacSha256(encoder.encode('WebAppData'), botToken);
  const computedHex = toHex(await hmacSha256(new Uint8Array(secretKey), dataCheckString));

  if (computedHex.toLowerCase() !== hash.toLowerCase()) {
    throw new Error('فشل التحقق التشفيري من Telegram initData');
  }

  const userJson = params.get('user');
  if (!userJson) {
    throw new Error('بيانات مستخدم تيليغرام غير متوفرة');
  }
  const userObj = JSON.parse(userJson);
  if (!userObj?.id) {
    throw new Error('معرف تيليغرام غير صالح');
  }

  return {
    id: String(userObj.id),
    first_name: userObj.first_name,
    last_name: userObj.last_name,
    username: userObj.username,
    auth_date: authDate,
  };
}

export async function signSessionJwt(payload: Omit<SessionPayload, 'exp'>, ttlSec = 43200): Promise<string> {
  const secret = Deno.env.get('APP_JWT_SECRET');
  if (!secret || secret.length < 32) {
    throw new Error('APP_JWT_SECRET غير مضبوط في أسرار الخادم');
  }

  const header = toBase64Url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSec,
  };
  const body = toBase64Url(encoder.encode(JSON.stringify(fullPayload)));
  const sig = toBase64Url(new Uint8Array(await hmacSha256(encoder.encode(secret), `${header}.${body}`)));
  return `${header}.${body}.${sig}`;
}

export async function verifySessionJwt(req: Request): Promise<SessionPayload> {
  const secret = Deno.env.get('APP_JWT_SECRET');
  if (!secret || secret.length < 32) {
    throw new Error('APP_JWT_SECRET غير مضبوط');
  }

  const rawHeader = req.headers.get('x-app-session') || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || '';
  const parts = rawHeader.split('.');
  if (parts.length !== 3) {
    throw new Error('رمز الجلسة مفقود أو غير صالح');
  }

  const [header, body, sig] = parts;
  const expectedSig = toBase64Url(new Uint8Array(await hmacSha256(encoder.encode(secret), `${header}.${body}`)));
  if (sig !== expectedSig) {
    throw new Error('توقيع الجلسة غير صالح');
  }

  const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as SessionPayload;
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    throw new Error('انتهت صلاحية الجلسة');
  }
  return payload;
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatDurationAr(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s} ثا`;
  if (s === 0) return `${m} د`;
  return `${m} د و ${s} ثا`;
}

export async function notifyAdminsResult(input: {
  subject: string;
  studentName: string;
  classGroup: string;
  school: string;
  telegramId: string;
  examTitle: string;
  score20: number;
  correctCount: number;
  wrongCount: number;
  totalQuestions: number;
  percentage: number;
  durationSec: number;
  certCode: string;
  weakLessons?: Array<{ lesson: string; correct: number; total: number; percent: number }>;
}): Promise<void> {
  try {
    const botToken = (Deno.env.get('TELEGRAM_BOT_TOKEN') ?? '').trim();
    if (!botToken) return;

    const rawAdmins = [
      Deno.env.get('ADMIN_TELEGRAM_IDS') ?? '',
      Deno.env.get('ADMIN_TELEGRAM_ID') ?? '',
    ]
      .join(',')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^\d+$/.test(s));

    const adminIds = Array.from(new Set(rawAdmins));
    if (adminIds.length === 0) return;

    const subjectLabel =
      input.subject === 'history_geo' ? '🧭 التاريخ والجغرافيا' : '📚 العلوم الإسلامية';

    const weakText =
      input.weakLessons && input.weakLessons.length > 0
        ? `\n⚠️ <b>محاور للمراجعة:</b> ${input.weakLessons
            .map((w) => `${escapeHtml(w.lesson)} (${w.correct}/${w.total})`)
            .join('، ')}`
        : '';

    const message = [
      `📊 <b>نتيجة اختبار جديد — ${subjectLabel}</b>`,
      ``,
      `👤 <b>التلميذ(ة):</b> ${escapeHtml(input.studentName || 'غير مسجل')}`,
      `🏫 <b>القسم:</b> ${escapeHtml(input.classGroup || '3 ثانوي')}`,
      `📝 <b>الاختبار:</b> ${escapeHtml(input.examTitle)}`,
      `🎯 <b>العلامة:</b> <b>${input.score20} / 20</b> (${input.percentage}%)`,
      `✅ <b>الصحيحة:</b> ${input.correctCount} | ❌ <b>الخاطئة:</b> ${input.wrongCount} من ${input.totalQuestions}`,
      `⏱️ <b>المدة:</b> ${formatDurationAr(input.durationSec)}`,
      `🏅 <b>الشهادة:</b> <code>${escapeHtml(input.certCode)}</code>`,
      `🆔 <b>Telegram ID:</b> <code>${escapeHtml(input.telegramId)}</code>${weakText}`,
    ].join('\n');

    await Promise.allSettled(
      adminIds.map(async (chatId) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        try {
          await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: chatId,
              text: message,
              parse_mode: 'HTML',
            }),
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
      }),
    );
  } catch {
    // لا يتم تعطيل تسليم الاختبار إذا تعذر إرسال الإشعار
  }
}
