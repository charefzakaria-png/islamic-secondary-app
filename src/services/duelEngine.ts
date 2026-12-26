import type { RealtimeChannel } from '@supabase/supabase-js';
import { ALL_INITIAL_QUESTIONS } from '../data/questions';
import type { OptionKey, QuestionRecord, SubjectId } from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export const DUEL_QUESTION_COUNT = 10;
export const DUEL_QUESTION_TIME_SEC = 15;
export const DUEL_MATCHMAKING_TIMEOUT_SEC = 10;

export interface DuelRoomState {
  id: string;
  roomCode: string;
  subject: SubjectId;
  mode: 'private' | 'random';
  status: 'waiting' | 'active' | 'finished' | 'cancelled';
  questionIds: string[];
  hostId: string;
  hostName: string;
  hostScore: number;
  hostProgress: number;
  hostTimeMs: number;
  hostFinished: boolean;
  guestId: string | null;
  guestName: string | null;
  guestScore: number;
  guestProgress: number;
  guestTimeMs: number;
  guestFinished: boolean;
  isBotMatch: boolean;
  isLocalOnly: boolean;
}

export interface BotQuestionPlan {
  isCorrect: boolean;
  delayMs: number;
}

const BOT_NAMES = [
  'روبوت العلوم الإسلامية الذكي 🤖',
  'منافس التحدي الآلي (التعليم الثانوي)',
  'مساعد المراجعة الذكي 🤖',
];

function getPoolForSubject(_subject?: SubjectId): QuestionRecord[] {
  return ALL_INITIAL_QUESTIONS;
}

export function pickDuelQuestions(
  subject: SubjectId,
  count = DUEL_QUESTION_COUNT,
): QuestionRecord[] {
  const pool = [...getPoolForSubject(subject)];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}

export function resolveDuelQuestionsByIds(
  subject: SubjectId,
  ids: string[],
): QuestionRecord[] {
  const pool = getPoolForSubject(subject);
  const byId = new Map(pool.map((q) => [q.id, q]));
  const resolved: QuestionRecord[] = [];
  for (const id of ids) {
    const found = byId.get(id);
    if (found) resolved.push(found);
  }
  return resolved.length > 0 ? resolved : pickDuelQuestions(subject, DUEL_QUESTION_COUNT);
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'B';
  for (let i = 0; i < 5; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function buildDuelInviteUrl(roomCode: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://islamiya-secondary-charef.surge.sh';
  return `${origin}/?duel=${encodeURIComponent(roomCode.toUpperCase())}`;
}

export function buildTelegramDuelInviteLink(
  roomCode: string,
  _subject: SubjectId,
  hostName: string,
): string {
  const url = buildDuelInviteUrl(roomCode);
  const text =
    `⚔️ أتحداك في مبارزة 1 ضد 1 في مادة العلوم الإسلامية!\n` +
    `المنافس: ${hostName}\n` +
    `كود الغرفة: ${roomCode}\n` +
    `ادخل الآن عبر الرابط أو أدخل الكود في قسم «المبارزة الثنائية»:\n` +
    `منصة العلوم الإسلامية للتعليم الثانوي — إشراف الأستاذ شارف زكرياء`;
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

export function extractDuelCodeFromUrl(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const direct = params.get('duel');
    if (direct && direct.trim().length >= 4) return direct.trim().toUpperCase();

    const startParam = params.get('tgWebAppStartParam') || '';
    if (startParam.toLowerCase().startsWith('duel_')) {
      return startParam.slice(5).trim().toUpperCase();
    }
  } catch {
    // تجاهل
  }
  return null;
}

export function createSmartBotOpponent(
  questionCount = DUEL_QUESTION_COUNT,
): { botName: string; plan: BotQuestionPlan[] } {
  const botName = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
  // دقة واقعية بين 70% و82% وزمن إجابة واقعي بين 3.5 ث و11 ثانية
  const accuracy = 0.7 + Math.random() * 0.12;
  const plan: BotQuestionPlan[] = Array.from({ length: questionCount }, () => ({
    isCorrect: Math.random() < accuracy,
    delayMs: Math.round(3200 + Math.random() * 7600),
  }));
  return { botName, plan };
}

function mapRowToRoom(row: any): DuelRoomState {
  return {
    id: String(row.id),
    roomCode: String(row.room_code),
    subject: row.subject === 'history_geo' ? 'history_geo' : 'islamic',
    mode: row.mode === 'random' ? 'random' : 'private',
    status: row.status || 'waiting',
    questionIds: Array.isArray(row.question_ids) ? row.question_ids.map(String) : [],
    hostId: String(row.host_id),
    hostName: String(row.host_name),
    hostScore: Number(row.host_score || 0),
    hostProgress: Number(row.host_progress || 0),
    hostTimeMs: Number(row.host_time_ms || 0),
    hostFinished: Boolean(row.host_finished),
    guestId: row.guest_id ? String(row.guest_id) : null,
    guestName: row.guest_name ? String(row.guest_name) : null,
    guestScore: Number(row.guest_score || 0),
    guestProgress: Number(row.guest_progress || 0),
    guestTimeMs: Number(row.guest_time_ms || 0),
    guestFinished: Boolean(row.guest_finished),
    isBotMatch: false,
    isLocalOnly: false,
  };
}

function isTestMode(): boolean {
  return (
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as { env?: { MODE?: string } }).env?.MODE === 'test')
  );
}

export async function createDuelRoom(params: {
  subject: SubjectId;
  mode: 'private' | 'random';
  hostId: string;
  hostName: string;
}): Promise<{ room: DuelRoomState; questions: QuestionRecord[] }> {
  const questions = pickDuelQuestions(params.subject, DUEL_QUESTION_COUNT);
  const questionIds = questions.map((q) => q.id);
  const roomCode = generateRoomCode();

  if (isSupabaseConfigured && supabase && !isTestMode()) {
    try {
      const { data, error } = await supabase
        .from('duel_rooms')
        .insert({
          room_code: roomCode,
          subject: params.subject,
          mode: params.mode,
          status: 'waiting',
          question_ids: questionIds,
          host_id: params.hostId,
          host_name: params.hostName,
        })
        .select('*')
        .single();

      if (!error && data) {
        return { room: mapRowToRoom(data), questions };
      }
    } catch {
      // السقوط الآمن للوضع المحلي في حال لم يُنفذ جدول duel_rooms بعد
    }
  }

  return {
    room: {
      id: `local-duel-${Date.now()}`,
      roomCode,
      subject: params.subject,
      mode: params.mode,
      status: 'waiting',
      questionIds,
      hostId: params.hostId,
      hostName: params.hostName,
      hostScore: 0,
      hostProgress: 0,
      hostTimeMs: 0,
      hostFinished: false,
      guestId: null,
      guestName: null,
      guestScore: 0,
      guestProgress: 0,
      guestTimeMs: 0,
      guestFinished: false,
      isBotMatch: false,
      isLocalOnly: true,
    },
    questions,
  };
}

export async function joinDuelRoomByCode(params: {
  roomCode: string;
  guestId: string;
  guestName: string;
}): Promise<{ room: DuelRoomState; questions: QuestionRecord[] }> {
  const cleanCode = params.roomCode.trim().toUpperCase();
  if (!cleanCode) {
    throw new Error('يرجى إدخال كود الغرفة أولاً');
  }

  if (!isSupabaseConfigured || !supabase || isTestMode()) {
    throw new Error(
      'الانضمام لغرفة صديق أونلاين يتطلب تفعيل جدول duel_rooms في Supabase، يمكنك تجربة المبارزة السريعة ضد روبوت البكالوريا الآن!',
    );
  }

  const { data: existing, error: fetchErr } = await supabase
    .from('duel_rooms')
    .select('*')
    .eq('room_code', cleanCode)
    .eq('status', 'waiting')
    .maybeSingle();

  if (fetchErr || !existing) {
    throw new Error('لم يتم العثور على غرفة انتظار بهذا الكود أو أن المبارزة قد بدأت بالفعل');
  }

  if (existing.host_id === params.guestId) {
    throw new Error('لا يمكنك الانضمام لغرفتك الخاصة؛ أرسل الكود لزميلك لينضم إليك');
  }

  const { data: updated, error: updErr } = await supabase
    .from('duel_rooms')
    .update({
      guest_id: params.guestId,
      guest_name: params.guestName,
      status: 'active',
      started_at: new Date().toISOString(),
    })
    .eq('id', existing.id)
    .eq('status', 'waiting')
    .select('*')
    .single();

  if (updErr || !updated) {
    throw new Error('سبقك تلميذ آخر إلى هذه الغرفة؛ جرّب إنشاء غرفة جديدة');
  }

  const room = mapRowToRoom(updated);
  const questions = resolveDuelQuestionsByIds(room.subject, room.questionIds);
  return { room, questions };
}

export async function findOpenRandomRoomOrCreate(params: {
  subject: SubjectId;
  playerId: string;
  playerName: string;
}): Promise<{
  role: 'host' | 'guest';
  room: DuelRoomState;
  questions: QuestionRecord[];
}> {
  if (isSupabaseConfigured && supabase && !isTestMode()) {
    try {
      const cutoffIso = new Date(Date.now() - 60 * 1000).toISOString();
      const { data: waitingRooms } = await supabase
        .from('duel_rooms')
        .select('*')
        .eq('status', 'waiting')
        .eq('mode', 'random')
        .eq('subject', params.subject)
        .neq('host_id', params.playerId)
        .gte('created_at', cutoffIso)
        .order('created_at', { ascending: true })
        .limit(3);

      for (const candidate of waitingRooms || []) {
        const { data: claimed, error: claimErr } = await supabase
          .from('duel_rooms')
          .update({
            guest_id: params.playerId,
            guest_name: params.playerName,
            status: 'active',
            started_at: new Date().toISOString(),
          })
          .eq('id', candidate.id)
          .eq('status', 'waiting')
          .select('*')
          .maybeSingle();

        if (!claimErr && claimed) {
          const room = mapRowToRoom(claimed);
          return {
            role: 'guest',
            room,
            questions: resolveDuelQuestionsByIds(room.subject, room.questionIds),
          };
        }
      }
    } catch {
      // في حال عدم توفر الشبكة أو جدول duel_rooms، نتابع لإنشاء غرفة وتفعيل الروبوت الذكي
    }
  }

  const created = await createDuelRoom({
    subject: params.subject,
    mode: 'random',
    hostId: params.playerId,
    hostName: params.playerName,
  });
  return { role: 'host', room: created.room, questions: created.questions };
}

export async function syncDuelProgress(params: {
  room: DuelRoomState;
  role: 'host' | 'guest';
  score: number;
  progress: number;
  timeMs: number;
  finished: boolean;
}): Promise<void> {
  if (params.room.isBotMatch || params.room.isLocalOnly || !supabase || isTestMode()) return;

  const patch =
    params.role === 'host'
      ? {
          host_score: params.score,
          host_progress: params.progress,
          host_time_ms: params.timeMs,
          host_finished: params.finished,
        }
      : {
          guest_score: params.score,
          guest_progress: params.progress,
          guest_time_ms: params.timeMs,
          guest_finished: params.finished,
        };

  try {
    await supabase.from('duel_rooms').update(patch).eq('id', params.room.id);
  } catch {
    // مزامنة صامتة غير معطلة
  }
}

export async function cancelWaitingDuelRoom(room: DuelRoomState | null): Promise<void> {
  if (!room || room.isBotMatch || room.isLocalOnly || !supabase || isTestMode()) return;
  try {
    await supabase
      .from('duel_rooms')
      .update({ status: 'cancelled' })
      .eq('id', room.id)
      .eq('status', 'waiting');
  } catch {
    // تجاهل
  }
}

export function subscribeToDuelRoom(
  room: DuelRoomState,
  onRoomChange: (updated: DuelRoomState) => void,
): () => void {
  if (room.isBotMatch || room.isLocalOnly || !supabase || isTestMode()) {
    return () => {};
  }

  let channel: RealtimeChannel | null = null;
  try {
    channel = supabase
      .channel(`duel-room-${room.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'duel_rooms',
          filter: `id=eq.${room.id}`,
        },
        (payload) => {
          if (payload.new) {
            onRoomChange(mapRowToRoom(payload.new));
          }
        },
      )
      .subscribe();
  } catch {
    // استخدام fallback polling أدناه
  }

  const pollId = window.setInterval(async () => {
    if (!supabase) return;
    try {
      const { data } = await supabase
        .from('duel_rooms')
        .select('*')
        .eq('id', room.id)
        .maybeSingle();
      if (data) onRoomChange(mapRowToRoom(data));
    } catch {
      // تجاهل
    }
  }, 2500);

  return () => {
    window.clearInterval(pollId);
    if (channel && supabase) {
      void supabase.removeChannel(channel);
    }
  };
}

export function evaluateDuelChoice(
  question: QuestionRecord,
  chosen: OptionKey | null,
): boolean {
  return chosen !== null && chosen === question.correctOption;
}
