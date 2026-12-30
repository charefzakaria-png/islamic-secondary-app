import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  RotateCcw,
  Send,
  Share2,
  Swords,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import {
  ActionButton,
  GlassCard,
  IslamicArchBanner,
  StatusAlert,
} from '../components/GlassUI';
import { ConfettiBurst } from '../components/MicroInteractions';
import { QuickStudentIdentityBar } from '../components/QuickStudentIdentityBar';
import { SupervisorFooter } from '../components/RichIslamicContent';
import { recordQuestionAnswered } from '../services/dailyStreak';
import {
  buildDuelInviteUrl,
  buildTelegramDuelInviteLink,
  cancelWaitingDuelRoom,
  createDuelRoom,
  createSmartBotOpponent,
  DUEL_MATCHMAKING_TIMEOUT_SEC,
  DUEL_QUESTION_COUNT,
  DUEL_QUESTION_TIME_SEC,
  evaluateDuelChoice,
  extractDuelCodeFromUrl,
  findOpenRandomRoomOrCreate,
  joinDuelRoomByCode,
  subscribeToDuelRoom,
  syncDuelProgress,
  type BotQuestionPlan,
  type DuelRoomState,
} from '../services/duelEngine';
import { addMistakeToBank } from '../services/mistakesBank';
import {
  getSavedStudentIdentity,
  recordStudentSubmission,
} from '../services/studentSubmissions';
import type {
  OptionKey,
  QuestionRecord,
  SubjectId,
  SubmissionWrongAnswer,
} from '../types';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const OPTION_LABELS: Record<OptionKey, string> = { A: 'أ', B: 'ب', C: 'ج', D: 'د' };

type DuelPhase = 'lobby' | 'waiting' | 'playing' | 'result';

export const DuelPage: React.FC = () => {
  const { student, navigate } = useApp();
  const { playFeedback } = useTheme();

  const subject: SubjectId = 'islamic';
  const [phase, setPhase] = useState<DuelPhase>('lobby');
  const [role, setRole] = useState<'host' | 'guest'>('host');
  const [room, setRoom] = useState<DuelRoomState | null>(null);
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [joinCode, setJoinCode] = useState(() => extractDuelCodeFromUrl() || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // عداد البحث العشوائي (10 ثوانٍ قبل تفعيل الروبوت الذكي)
  const [waitCountdown, setWaitCountdown] = useState(DUEL_MATCHMAKING_TIMEOUT_SEC);

  // حالة جولة اللعب
  const [qIndex, setQIndex] = useState(0);
  const [questionTimer, setQuestionTimer] = useState(DUEL_QUESTION_TIME_SEC);
  const [chosenOption, setChosenOption] = useState<OptionKey | null>(null);
  const [myScore, setMyScore] = useState(0);
  const [myTimeMs, setMyTimeMs] = useState(0);
  const [wrongAnswers, setWrongAnswers] = useState<SubmissionWrongAnswer[]>([]);
  const [confettiKey, setConfettiKey] = useState(0);

  // حالة المنافس (بشري عبر Realtime أو روبوت ذكي)
  const [opponentName, setOpponentName] = useState('المنافس');
  const [opponentScore, setOpponentScore] = useState(0);
  const [opponentProgress, setOpponentProgress] = useState(0);
  const [opponentTimeMs, setOpponentTimeMs] = useState(0);
  const [botPlan, setBotPlan] = useState<BotQuestionPlan[] | null>(null);

  const qStartedAtRef = useRef<number>(Date.now());
  const submittedDuelRef = useRef(false);

  const identity = useMemo(() => getSavedStudentIdentity(student), [student]);
  const myName = identity.fullName || 'تلميذ البكالوريا';
  const myId = identity.telegramId;

  // الاشتراك الفوري في تحديثات الغرفة عبر Supabase Realtime
  useEffect(() => {
    if (!room || room.isBotMatch || room.isLocalOnly) return;
    if (phase !== 'waiting' && phase !== 'playing' && phase !== 'result') return;

    return subscribeToDuelRoom(room, (updated) => {
      setRoom(updated);
      if (role === 'host') {
        if (updated.guestName) setOpponentName(updated.guestName);
        setOpponentScore(updated.guestScore);
        setOpponentProgress(updated.guestProgress);
        setOpponentTimeMs(updated.guestTimeMs);
      } else {
        setOpponentName(updated.hostName);
        setOpponentScore(updated.hostScore);
        setOpponentProgress(updated.hostProgress);
        setOpponentTimeMs(updated.hostTimeMs);
      }

      if (phase === 'waiting' && updated.status === 'active' && updated.guestId) {
        playFeedback('success');
        startPlayingArena();
      }
    });
  }, [room?.id, room?.isBotMatch, room?.isLocalOnly, phase, role, playFeedback]);

  const startPlayingArena = () => {
    setQIndex(0);
    setQuestionTimer(DUEL_QUESTION_TIME_SEC);
    setChosenOption(null);
    setMyScore(0);
    setMyTimeMs(0);
    setWrongAnswers([]);
    submittedDuelRef.current = false;
    qStartedAtRef.current = Date.now();
    setPhase('playing');
  };

  const launchSmartBotFallback = () => {
    if (!room) return;
    void cancelWaitingDuelRoom(room);
    const { botName, plan } = createSmartBotOpponent(questions.length || DUEL_QUESTION_COUNT);
    setRoom((prev) =>
      prev
        ? {
            ...prev,
            isBotMatch: true,
            status: 'active',
            guestName: botName,
          }
        : prev,
    );
    setOpponentName(botName);
    setOpponentScore(0);
    setOpponentProgress(0);
    setOpponentTimeMs(0);
    setBotPlan(plan);
    playFeedback('success');
    startPlayingArena();
  };

  // عداد الانتظار التنازلي في وضع البحث العشوائي (10 ثوانٍ -> روبوت البكالوريا تلقائياً)
  useEffect(() => {
    if (phase !== 'waiting' || !room || room.mode !== 'random') return;
    if (waitCountdown <= 0) {
      launchSmartBotFallback();
      return;
    }
    const t = window.setTimeout(() => setWaitCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phase, room, waitCountdown]);

  // محاكاة تقدم الروبوت الذكي بسرعات واقعية أثناء اللعب
  useEffect(() => {
    if (phase !== 'playing' || !room?.isBotMatch || !botPlan) return;
    let cancelled = false;
    const timers: number[] = [];
    let cumulativeMs = 0;
    let botScoreAcc = 0;

    botPlan.forEach((step, idx) => {
      cumulativeMs += step.delayMs;
      const timerId = window.setTimeout(() => {
        if (cancelled) return;
        if (step.isCorrect) botScoreAcc += 1;
        setOpponentScore(botScoreAcc);
        setOpponentProgress(idx + 1);
        setOpponentTimeMs(cumulativeMs);
      }, cumulativeMs);
      timers.push(timerId);
    });

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [phase, room?.isBotMatch, botPlan]);

  // مؤقت السؤال (15 ثانية لكل سؤال)
  useEffect(() => {
    if (phase !== 'playing' || chosenOption !== null) return;
    if (questionTimer <= 0) {
      handleAnswerQuestion(null);
      return;
    }
    const id = window.setTimeout(() => setQuestionTimer((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, questionTimer, chosenOption, qIndex]);

  const currentQuestion = questions[qIndex];

  const handleAnswerQuestion = (option: OptionKey | null) => {
    if (phase !== 'playing' || chosenOption !== null || !currentQuestion) return;

    const elapsed = Math.min(
      DUEL_QUESTION_TIME_SEC * 1000,
      Math.max(400, Date.now() - qStartedAtRef.current),
    );
    const isCorrect = evaluateDuelChoice(currentQuestion, option);
    const nextScore = myScore + (isCorrect ? 1 : 0);
    const nextTime = myTimeMs + elapsed;
    const nextProgress = qIndex + 1;
    const isLast = nextProgress >= questions.length;

    setChosenOption(option ?? 'A');
    setMyScore(nextScore);
    setMyTimeMs(nextTime);
    recordQuestionAnswered(1);

    let nextWrongAnswers = wrongAnswers;
    if (isCorrect) {
      playFeedback('success');
      setConfettiKey((k) => k + 1);
    } else {
      playFeedback('error');
      const miss: SubmissionWrongAnswer = {
        questionCode: currentQuestion.code,
        questionText: currentQuestion.questionText,
        chosenText: option ? currentQuestion.options[option] : 'انتهى الوقت دون إجابة',
        correctText: currentQuestion.options[currentQuestion.correctOption],
        lessonName: currentQuestion.lessonName,
        explanation: currentQuestion.explanation,
      };
      nextWrongAnswers = [...wrongAnswers, miss];
      setWrongAnswers(nextWrongAnswers);

      // حفظ تلقائي للخطأ في بنك «أخطائي» الذكي
      addMistakeToBank({
        subject,
        lessonName: currentQuestion.lessonName,
        questionCode: currentQuestion.code,
        questionText: currentQuestion.questionText,
        options: currentQuestion.options,
        correctOption: currentQuestion.correctOption,
        explanation: currentQuestion.explanation,
        lastChosenOption: option,
      });
    }

    if (room) {
      void syncDuelProgress({
        room,
        role,
        score: nextScore,
        progress: nextProgress,
        timeMs: nextTime,
        finished: isLast,
      });
    }

    // الانتقال التلقائي للسؤال التالي بعد استعراض سريع للتعليل
    window.setTimeout(() => {
      if (!isLast) {
        setQIndex(nextProgress);
        setChosenOption(null);
        setQuestionTimer(DUEL_QUESTION_TIME_SEC);
        qStartedAtRef.current = Date.now();
      } else {
        // إكمال حساب نتيجة الروبوت إن أنهى اللاعب قبله
        if (room?.isBotMatch && botPlan) {
          const finalBotScore = botPlan.filter((p) => p.isCorrect).length;
          const finalBotTime = botPlan.reduce((sum, p) => sum + p.delayMs, 0);
          setOpponentScore(finalBotScore);
          setOpponentProgress(botPlan.length);
          setOpponentTimeMs(finalBotTime);
        }

        if (!submittedDuelRef.current) {
          submittedDuelRef.current = true;
          recordStudentSubmission({
            studentProfile: student,
            studentName: myName,
            classGroup: identity.classGroup || 'السنة الثالثة ثانوي',
            subject,
            lessonOrChallenge: 'مبارزة 1 ضد 1 (العلوم الإسلامية)',
            groupCode: `DUEL-${room?.roomCode || 'LIVE'}`,
            correctCount: nextScore,
            totalQuestions: questions.length,
            durationSec: Math.max(1, Math.round(nextTime / 1000)),
            wrongAnswers: nextWrongAnswers,
          });
        }

        setPhase('result');
      }
    }, 1400);
  };

  const handleCreatePrivate = async () => {
    setBusy(true);
    setError(null);
    playFeedback('tap');
    try {
      const created = await createDuelRoom({
        subject,
        mode: 'private',
        hostId: myId,
        hostName: myName,
      });
      setRole('host');
      setRoom(created.room);
      setQuestions(created.questions);
      setOpponentName('في انتظار صديقك...');
      setOpponentScore(0);
      setOpponentProgress(0);
      setBotPlan(null);
      setPhase('waiting');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleJoinPrivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setError(null);
    playFeedback('tap');
    try {
      const joined = await joinDuelRoomByCode({
        roomCode: joinCode,
        guestId: myId,
        guestName: myName,
      });
      setRole('guest');
      setRoom(joined.room);
      setQuestions(joined.questions);
      setOpponentName(joined.room.hostName);
      setOpponentScore(joined.room.hostScore);
      setOpponentProgress(joined.room.hostProgress);
      setBotPlan(null);
      playFeedback('success');
      startPlayingArena();
    } catch (err) {
      setError((err as Error).message);
      playFeedback('error');
    } finally {
      setBusy(false);
    }
  };

  const handleFindRandom = async () => {
    setBusy(true);
    setError(null);
    playFeedback('tap');
    try {
      const res = await findOpenRandomRoomOrCreate({
        subject,
        playerId: myId,
        playerName: myName,
      });
      setRole(res.role);
      setRoom(res.room);
      setQuestions(res.questions);
      setBotPlan(null);

      if (res.role === 'guest' && res.room.status === 'active') {
        setOpponentName(res.room.hostName);
        setOpponentScore(res.room.hostScore);
        setOpponentProgress(res.room.hostProgress);
        playFeedback('success');
        startPlayingArena();
      } else {
        setOpponentName('جاري البحث عن منافس...');
        setWaitCountdown(DUEL_MATCHMAKING_TIMEOUT_SEC);
        setPhase('waiting');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveWaiting = () => {
    playFeedback('tap');
    void cancelWaitingDuelRoom(room);
    setRoom(null);
    setPhase('lobby');
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    playFeedback('tap');
    const url = buildDuelInviteUrl(room.roomCode);
    try {
      await navigator.clipboard.writeText(`${room.roomCode} — ${url}`);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // تجاهل
    }
  };

  const handleShareTelegramInvite = () => {
    if (!room) return;
    playFeedback('tap');
    const link = buildTelegramDuelInviteLink(room.roomCode, room.subject, myName);
    const win = window as unknown as {
      Telegram?: { WebApp?: { openTelegramLink?: (u: string) => void } };
    };
    if (win.Telegram?.WebApp?.openTelegramLink) {
      win.Telegram.WebApp.openTelegramLink(link);
    } else {
      window.open(link, '_blank', 'noopener,noreferrer');
    }
  };

  const handleShareResult = () => {
    playFeedback('tap');
    const outcome =
      myScore > opponentScore
        ? '🏆 فزت في المبارزة!'
        : myScore < opponentScore
          ? '⚔️ مبارزة حماسية!'
          : '🤝 تعادلنا في المبارزة!';
    const text =
      `${outcome}\n` +
      `المادة: العلوم الإسلامية\n` +
      `نتيجتي: ${myScore}/${questions.length} (${Math.round(myTimeMs / 1000)} ث) ضد ${opponentName} (${opponentScore}/${questions.length})\n` +
      `منصة العلوم الإسلامية للتعليم الثانوي — إشراف الأستاذ شارف زكرياء`;
    const link = `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodeURIComponent(text)}`;
    window.open(link, '_blank', 'noopener,noreferrer');
  };

  // =========================================================
  // العرض 1: ساحة اختيار نوع المبارزة (Lobby)
  // =========================================================
  if (phase === 'lobby') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              playFeedback('tap');
              navigate('home');
            }}
            className="tactile-press inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
            style={{ color: 'var(--accent-gold-text)' }}
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للرئيسية</span>
          </button>

          <span
            className="text-[11px] font-bold border px-2.5 py-0.5 rounded-full"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--border-gold)',
              color: 'var(--accent-gold-text)',
            }}
          >
            إشراف الأستاذ شارف زكرياء
          </span>
        </div>

        <IslamicArchBanner
          theme="emerald"
          backgroundImage="/images/portals/duel-arena.webp"
          badge="منافسة مباشرة • 10 أسئلة × 15 ثانية"
          title="المبارزة الثنائية 1 ضد 1 (العلوم الإسلامية)"
          subtitle="تحدّ صديقك بكود غرفة خاص أو واجه منافساً أونلاين في سباق السرعة والدقة!"
        />

        <QuickStudentIdentityBar compact />

        {error && <StatusAlert type="error" message={error} onClose={() => setError(null)} />}

        {/* بطاقة المادة الثابتة: العلوم الإسلامية */}
        <GlassCard className="p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--accent-islamic-text)' }}>
            <BookOpen className="w-4 h-4" />
            <span>مادة المبارزة: العلوم الإسلامية</span>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border" style={{ backgroundColor: 'var(--accent-islamic-soft)', borderColor: 'var(--accent-islamic-border)', color: 'var(--accent-islamic-text)' }}>
            10 أسئلة عشوائية
          </span>
        </GlassCard>

        {/* خيار البحث العشوائي أونلاين + الروبوت الذكي */}
        <GlassCard goldBorder className="p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div
              className="w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-gold-soft)',
                borderColor: 'var(--border-gold)',
                color: 'var(--accent-gold-text)',
              }}
            >
              <Swords className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-sm font-extrabold">
                البحث عن منافس أونلاين (مبارزة سريعة)
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                يبحث تلقائياً عن تلميذ متصل في نفس المادة، وإذا لم يتوفر منافس خلال 10 ثوانٍ تدخل فوراً ضد <strong>روبوت البكالوريا الذكي</strong> دون انتظار!
              </p>
            </div>
          </div>

          <ActionButton
            variant="gold"
            fullWidth
            disabled={busy}
            onClick={handleFindRandom}
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Swords className="w-4 h-4" />}
            <span>ابحث عن منافس وابدأ المبارزة</span>
          </ActionButton>
        </GlassCard>

        {/* خيار تحدّ صديقك (غرفة خاصة) */}
        <GlassCard className="p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div
              className="w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-islamic-soft)',
                borderColor: 'var(--accent-islamic-border)',
                color: 'var(--accent-islamic-text)',
              }}
            >
              <Users className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-sm font-extrabold">
                تحدّ صديقك (غرفة خاصة بكود ورابط)
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                أنشئ غرفة خاصة وأرسل الرابط لزميلك في تيليغرام لتتنافسا على نفس الـ 10 أسئلة مباشرة.
              </p>
            </div>
          </div>

          <ActionButton
            variant="emerald"
            fullWidth
            disabled={busy}
            onClick={handleCreatePrivate}
          >
            <Send className="w-4 h-4" />
            <span>إنشاء غرفة خاصة ودعوة صديق</span>
          </ActionButton>

          <form
            onSubmit={handleJoinPrivate}
            className="pt-2.5 border-t flex items-center gap-2"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="relative flex-1">
              <KeyRound
                className="w-4 h-4 absolute right-3 top-2.5 pointer-events-none"
                style={{ color: 'var(--accent-gold)' }}
              />
              <input
                type="text"
                dir="ltr"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="أدخل كود الغرفة (مثال: B4K9M2)"
                className="glass-input w-full rounded-xl pr-9 pl-3 py-2 text-xs font-mono font-bold uppercase text-center"
              />
            </div>
            <button
              type="submit"
              disabled={busy || joinCode.trim().length < 4}
              className="tactile-press shrink-0 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50"
              style={{
                background: 'var(--btn-gold-bg)',
                color: 'var(--btn-gold-text)',
              }}
            >
              انضمام
            </button>
          </form>
        </GlassCard>

        <SupervisorFooter />
      </div>
    );
  }

  // =========================================================
  // العرض 2: غرفة الانتظار (Waiting Room)
  // =========================================================
  if (phase === 'waiting' && room) {
    return (
      <div className="space-y-4">
        <GlassCard goldBorder className="p-5 text-center space-y-4">
          <div
            className="w-16 h-16 mx-auto rounded-full border-2 flex items-center justify-center animate-pulse"
            style={{
              backgroundColor: 'var(--accent-gold-soft)',
              borderColor: 'var(--accent-gold)',
              color: 'var(--accent-gold-text)',
            }}
          >
            <Swords className="w-8 h-8" />
          </div>

          {room.mode === 'private' ? (
            <>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-extrabold">
                  غرفة المبارزة الخاصة جاهزة!
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  شارك الكود أو رابط الدعوة مع صديقك لتنطلق المبارزة فور دخوله.
                </p>
              </div>

              <div
                className="rounded-2xl border p-4 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-gold)',
                }}
              >
                <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  كود الغرفة
                </span>
                <div
                  dir="ltr"
                  className="font-mono text-2xl font-extrabold tracking-widest"
                  style={{ color: 'var(--accent-gold-text)' }}
                >
                  {room.roomCode}
                </div>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="tactile-press inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
                  style={{ color: 'var(--accent-islamic-text)' }}
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'تم نسخ الكود والرابط ✓' : 'نسخ الكود ورابط الدعوة'}</span>
                </button>
              </div>

              <div className="space-y-2">
                <ActionButton variant="emerald" fullWidth onClick={handleShareTelegramInvite}>
                  <Send className="w-4 h-4" />
                  <span>إرسال دعوة مباشرة عبر تيليغرام</span>
                </ActionButton>
                <ActionButton variant="gold" fullWidth onClick={launchSmartBotFallback}>
                  <Bot className="w-4 h-4" />
                  <span>أو العب فوراً ضد روبوت البكالوريا الذكي</span>
                </ActionButton>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-extrabold">
                  جاري البحث عن منافس أونلاين...
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  إذا لم ينضم منافس خلال{' '}
                  <strong style={{ color: 'var(--accent-gold-text)' }}>
                    {waitCountdown} ثانية
                  </strong>{' '}
                  ستبدأ المبارزة تلقائياً ضد روبوت البكالوريا الذكي!
                </p>
              </div>

              <div
                className="h-2.5 rounded-full overflow-hidden max-w-xs mx-auto"
                style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-1000"
                  style={{
                    width: `${Math.round(((DUEL_MATCHMAKING_TIMEOUT_SEC - waitCountdown) / DUEL_MATCHMAKING_TIMEOUT_SEC) * 100)}%`,
                    background: 'linear-gradient(270deg, var(--accent-islamic), var(--accent-gold))',
                  }}
                />
              </div>

              <ActionButton variant="gold" fullWidth onClick={launchSmartBotFallback}>
                <Bot className="w-4 h-4" />
                <span>ابدأ الآن ضد روبوت البكالوريا</span>
              </ActionButton>
            </>
          )}

          <ActionButton variant="outline" fullWidth onClick={handleLeaveWaiting}>
            <span>إلغاء والعودة</span>
          </ActionButton>
        </GlassCard>
      </div>
    );
  }

  // =========================================================
  // العرض 3: ساحة المبارزة الحية (Playing Arena)
  // =========================================================
  if (phase === 'playing' && currentQuestion) {
    const timerPct = Math.round((questionTimer / DUEL_QUESTION_TIME_SEC) * 100);
    const urgent = questionTimer <= 5;
    const isAnswered = chosenOption !== null;

    return (
      <div className="space-y-3.5 pb-6">
        <ConfettiBurst burstKey={confettiKey} />

        {/* لوحة النتائج والتقدم المباشرة للاعبَين */}
        <GlassCard goldBorder className="p-3.5 space-y-2.5">
          <div className="grid grid-cols-3 items-center gap-2 text-center">
            <div className="text-right">
              <div className="text-[11px] font-bold truncate" style={{ color: 'var(--accent-islamic-text)' }}>
                {myName}
              </div>
              <div className="font-display text-lg font-extrabold">{myScore}</div>
              <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round(((qIndex + (isAnswered ? 1 : 0)) / questions.length) * 100)}%`,
                    backgroundColor: 'var(--accent-islamic)',
                  }}
                />
              </div>
            </div>

            <div className="flex flex-col items-center">
              <span className="text-[10px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                السؤال {qIndex + 1}/{questions.length}
              </span>
              <div
                className={`mt-1 inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 font-mono text-sm font-extrabold ${
                  urgent ? 'animate-pulse' : ''
                }`}
                style={
                  urgent
                    ? {
                        backgroundColor: 'var(--error-bg)',
                        borderColor: 'var(--error-border)',
                        color: 'var(--error-badge)',
                      }
                    : {
                        backgroundColor: 'var(--accent-gold-soft)',
                        borderColor: 'var(--border-gold)',
                        color: 'var(--accent-gold-text)',
                      }
                }
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{questionTimer}ث</span>
              </div>
            </div>

            <div className="text-left">
              <div className="text-[11px] font-bold truncate" style={{ color: 'var(--accent-hg-text)' }}>
                {opponentName}
              </div>
              <div className="font-display text-lg font-extrabold">{opponentScore}</div>
              <div className="h-1.5 rounded-full overflow-hidden mt-1" style={{ backgroundColor: 'var(--bg-surface-subtle)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.round((opponentProgress / questions.length) * 100)}%`,
                    backgroundColor: 'var(--accent-hg)',
                  }}
                />
              </div>
            </div>
          </div>

          <div
            className="h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-1000"
              style={{
                width: `${timerPct}%`,
                backgroundColor: urgent ? '#EF4444' : 'var(--accent-gold)',
              }}
            />
          </div>
        </GlassCard>

        {/* بطاقة السؤال والخيارات */}
        <GlassCard className="p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span
              className="px-2.5 py-0.5 rounded-full border font-bold"
              style={{
                backgroundColor: 'var(--accent-islamic-soft)',
                borderColor: 'var(--accent-islamic-border)',
                color: 'var(--accent-islamic-text)',
              }}
            >
              {currentQuestion.lessonName}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>{currentQuestion.questionType}</span>
          </div>

          <p className="font-question text-sm sm:text-base font-bold leading-relaxed">
            {currentQuestion.questionText}
          </p>

          <div className="space-y-2">
            {OPTION_KEYS.map((key) => {
              const isRight = isAnswered && key === currentQuestion.correctOption;
              const isWrongPicked =
                isAnswered && key === chosenOption && key !== currentQuestion.correctOption;

              let btnStyle: React.CSSProperties = {
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              };
              if (isRight) {
                btnStyle = {
                  backgroundColor: 'var(--success-bg)',
                  borderColor: 'var(--success-border)',
                  color: 'var(--success-text)',
                };
              } else if (isWrongPicked) {
                btnStyle = {
                  backgroundColor: 'var(--error-bg)',
                  borderColor: 'var(--error-border)',
                  color: 'var(--error-text)',
                };
              }

              return (
                <button
                  key={key}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleAnswerQuestion(key)}
                  style={btnStyle}
                  className="tactile-press w-full min-h-[52px] text-right p-3 rounded-xl border flex items-start gap-2.5 transition"
                >
                  <span
                    className="w-6 h-6 rounded-lg border flex items-center justify-center text-xs font-bold shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-gold)',
                      color: 'var(--accent-gold-text)',
                    }}
                  >
                    {OPTION_LABELS[key]}
                  </span>
                  <span className="font-question flex-1 text-xs sm:text-sm leading-relaxed">
                    {currentQuestion.options[key]}
                  </span>
                  {isRight && (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--success-badge)' }} />
                  )}
                  {isWrongPicked && (
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--error-badge)' }} />
                  )}
                </button>
              );
            })}
          </div>
        </GlassCard>
      </div>
    );
  }

  // =========================================================
  // العرض 4: شاشة نتيجة المبارزة والمقارنة البصرية
  // =========================================================
  const mySeconds = Math.max(1, Math.round(myTimeMs / 1000));
  const oppSeconds = Math.max(1, Math.round(opponentTimeMs / 1000));
  const winner =
    myScore > opponentScore
      ? 'me'
      : myScore < opponentScore
        ? 'opponent'
        : myTimeMs <= opponentTimeMs
          ? 'me'
          : 'draw';

  return (
    <div className="space-y-4">
      <IslamicArchBanner
        backgroundImage="/images/portals/duel-arena.webp"
        badge="نتيجة المبارزة الثنائية 1 ضد 1"
        title={
          winner === 'me'
            ? '🏆 مبارك! أنت الفائز في المبارزة'
            : winner === 'draw'
              ? '🤝 تعادل رائع ومنافسة متقاربة'
              : '⚔️ جولة قوية — جرّب الإعادة للفوز!'
        }
        subtitle="مادة العلوم الإسلامية • إشراف الأستاذ شارف زكرياء"
      />

      {/* بطاقة المقارنة بين اللاعبين */}
      <div className="grid grid-cols-2 gap-2.5">
        <GlassCard goldBorder={winner === 'me'} className="p-4 text-center space-y-2">
          <div className="flex items-center justify-center gap-1 text-xs font-extrabold" style={{ color: 'var(--accent-islamic-text)' }}>
            {winner === 'me' && <Trophy className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />}
            <span className="truncate">{myName}</span>
          </div>
          <div className="font-display text-3xl font-extrabold" style={{ color: 'var(--accent-gold-text)' }}>
            {myScore}/{questions.length}
          </div>
          <div className="text-[11px] space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
            <div>الدقة: {Math.round((myScore / Math.max(1, questions.length)) * 100)}%</div>
            <div>السرعة: {mySeconds} ثانية</div>
          </div>
        </GlassCard>

        <GlassCard goldBorder={winner === 'opponent'} className="p-4 text-center space-y-2">
          <div className="flex items-center justify-center gap-1 text-xs font-extrabold" style={{ color: 'var(--accent-hg-text)' }}>
            {winner === 'opponent' && <Trophy className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />}
            <span className="truncate">{opponentName}</span>
          </div>
          <div className="font-display text-3xl font-extrabold">
            {opponentScore}/{questions.length}
          </div>
          <div className="text-[11px] space-y-0.5" style={{ color: 'var(--text-secondary)' }}>
            <div>الدقة: {Math.round((opponentScore / Math.max(1, questions.length)) * 100)}%</div>
            <div>السرعة: {oppSeconds} ثانية</div>
          </div>
        </GlassCard>
      </div>

      {wrongAnswers.length > 0 && (
        <GlassCard className="p-3.5 text-xs space-y-1">
          <strong style={{ color: 'var(--accent-gold-text)' }}>
            💡 تم حفظ {wrongAnswers.length} أخطاء تلقائياً في «بنك أخطائي الذكي»
          </strong>
          <p style={{ color: 'var(--text-secondary)' }}>
            يمكنك مراجعتها وإتقانها في أي وقت من قسم بنك أخطائي.
          </p>
        </GlassCard>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <ActionButton
          variant="gold"
          fullWidth
          onClick={() => {
            playFeedback('tap');
            setRoom(null);
            setPhase('lobby');
          }}
        >
          <RotateCcw className="w-4 h-4" />
          <span>إعادة المبارزة</span>
        </ActionButton>

        <ActionButton variant="emerald" fullWidth onClick={handleShareResult}>
          <Share2 className="w-4 h-4" />
          <span>مشاركة النتيجة</span>
        </ActionButton>
      </div>

      <ActionButton variant="outline" fullWidth onClick={() => navigate('home')}>
        <span>العودة للرئيسية</span>
      </ActionButton>

      <SupervisorFooter />
    </div>
  );
};
