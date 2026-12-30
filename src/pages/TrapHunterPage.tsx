import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Flame,
  Lightbulb,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useApp } from '../app/AppContext';
import { useTheme } from '../app/ThemeContext';
import {
  ActionButton,
  GlassCard,
  IslamicArchBanner,
} from '../components/GlassUI';
import { ConfettiBurst } from '../components/MicroInteractions';
import { QuickStudentIdentityBar } from '../components/QuickStudentIdentityBar';
import { SupervisorFooter } from '../components/RichIslamicContent';
import {
  TRAP_FILTER_TABS,
  TRAP_HUNTER_EXERCISES,
  type TrapFilterCategory,
  type TrapHunterExercise,
} from '../data/trapHunter';
import { recordQuestionAnswered } from '../services/dailyStreak';
import { recordStudentSubmission } from '../services/studentSubmissions';
import type { SubmissionWrongAnswer } from '../types';

const OPTION_LABELS = ['أ', 'ب', 'ج', 'د'];

export const TrapHunterPage: React.FC = () => {
  const { student, navigate } = useApp();
  const { playFeedback } = useTheme();

  const [categoryFilter, setCategoryFilter] = useState<'all' | TrapFilterCategory>('all');
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [confettiKey, setConfettiKey] = useState(0);
  const [shakeIdx, setShakeIdx] = useState<number | null>(null);
  const [wrongAnswers, setWrongAnswers] = useState<SubmissionWrongAnswer[]>([]);
  const [done, setDone] = useState(false);
  const startedAtRef = useRef<number>(Date.now());

  const activeExercises = useMemo(() => {
    if (categoryFilter === 'all') return TRAP_HUNTER_EXERCISES;
    return TRAP_HUNTER_EXERCISES.filter((ex) => ex.filterCategory === categoryFilter);
  }, [categoryFilter]);

  const total = activeExercises.length;
  const current: TrapHunterExercise =
    activeExercises[index] || activeExercises[0] || TRAP_HUNTER_EXERCISES[0];
  const answered = picked !== null;

  const handleSelectCategory = (nextCat: 'all' | TrapFilterCategory) => {
    playFeedback('tap');
    setCategoryFilter(nextCat);
    setIndex(0);
    setPicked(null);
    setScore(0);
    setStreak(0);
    setWrongAnswers([]);
    setDone(false);
    startedAtRef.current = Date.now();
  };

  const handlePick = (optIdx: number) => {
    if (answered) return;
    setPicked(optIdx);
    recordQuestionAnswered(1);

    if (optIdx === current.correctIndex) {
      setScore((s) => s + 1);
      setStreak((st) => {
        const nextSt = st + 1;
        setBestStreak((b) => Math.max(b, nextSt));
        return nextSt;
      });
      setConfettiKey((k) => k + 1);
      playFeedback('success');
    } else {
      setStreak(0);
      setShakeIdx(optIdx);
      setWrongAnswers((prev) => [
        ...prev,
        {
          questionCode: current.id.toUpperCase(),
          questionText: `[فخ منهجي] ${current.bacQuestion} — إجابة التلميذ: ${current.studentWrongAnswer}`,
          chosenText: current.options[optIdx],
          correctText: current.options[current.correctIndex],
          lessonName: current.unitLabel,
          explanation: `${current.modelCorrection} | ${current.methodologyRule}`,
        },
      ]);
      playFeedback('error');
      window.setTimeout(() => setShakeIdx(null), 500);
    }
  };

  const handleNext = () => {
    playFeedback('tap');
    if (index < total - 1) {
      setIndex((i) => i + 1);
      setPicked(null);
      setShakeIdx(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const durationSec = Math.max(
        1,
        Math.round((Date.now() - startedAtRef.current) / 1000),
      );
      const tabLabel =
        TRAP_FILTER_TABS.find((t) => t.id === categoryFilter)?.label || 'شامل';
      recordStudentSubmission({
        studentProfile: student,
        subject: 'islamic',
        lessonOrChallenge: `صيد الفخاخ المنهجية (${tabLabel})`,
        groupCode: `TRAP-${categoryFilter.toUpperCase()}`,
        correctCount: score,
        totalQuestions: total,
        durationSec,
        wrongAnswers,
      });
      setDone(true);
    }
  };

  const handleReset = () => {
    playFeedback('tap');
    setIndex(0);
    setPicked(null);
    setScore(0);
    setStreak(0);
    setWrongAnswers([]);
    startedAtRef.current = Date.now();
    setDone(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playFeedback('tap');
            navigate('islamic_home');
          }}
          className="tactile-press inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
          style={{ color: 'var(--accent-gold-text)' }}
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لبوابة العلوم الإسلامية</span>
        </button>

        <span
          className="text-[11px] font-bold border px-2.5 py-0.5 rounded-full"
          style={{
            backgroundColor: 'var(--accent-islamic-soft)',
            borderColor: 'var(--accent-islamic-border)',
            color: 'var(--accent-islamic-text)',
          }}
        >
          إشراف الأستاذ شارف زكرياء
        </span>
      </div>

      <IslamicArchBanner
        backgroundImage="/images/portals/traps-hunter.webp"
        badge={`منهجية البكالوريا • ${TRAP_HUNTER_EXERCISES.length} تمريناً تطبيقياً`}
        title="تدريب صيد الفخاخ المنهجية"
        subtitle="اكتشف الأخطاء المنهجية الشائعة في إجابات التلاميذ وتعلّم القاعدة الذهبية لتفادي ضياع النقاط يوم الامتحان!"
      />

      <QuickStudentIdentityBar compact />

      {/* أزرار التصفية السريعة حسب المحور */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TRAP_FILTER_TABS.map((tab) => {
          const active = categoryFilter === tab.id;
          const count =
            tab.id === 'all'
              ? TRAP_HUNTER_EXERCISES.length
              : TRAP_HUNTER_EXERCISES.filter((ex) => ex.filterCategory === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectCategory(tab.id)}
              style={
                active
                  ? {
                      background: 'var(--btn-emerald-bg)',
                      color: 'var(--btn-emerald-text)',
                      borderColor: 'var(--accent-islamic-border)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-subtle)',
                      color: 'var(--text-secondary)',
                      borderColor: 'var(--border-subtle)',
                    }
              }
              className="tactile-press shrink-0 rounded-full px-3 py-1.5 text-xs font-bold border transition"
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {done ? (
        <GlassCard goldBorder className="p-5 text-center space-y-4">
          <Trophy className="w-12 h-12 mx-auto" style={{ color: 'var(--accent-gold)' }} />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-extrabold">
              أتممت دورة صيد الفخاخ المنهجية!
            </h2>
            <p className="text-sm font-bold" style={{ color: 'var(--accent-islamic-text)' }}>
              اكتشفت {score} فخاً من أصل {total} ({Math.round((score / Math.max(1, total)) * 100)}%)
            </p>
            {bestStreak >= 2 && (
              <p className="text-xs font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                🔥 أطول سلسلة إجابات صحيحة متتالية: {bestStreak}
              </p>
            )}
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              تم تسجيل نتيجتك وإرسالها إلى لوحة متابعة الأستاذ شارف زكرياء.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            <ActionButton variant="gold" fullWidth onClick={handleReset}>
              <RotateCcw className="w-4 h-4" />
              <span>إعادة هذا المحور</span>
            </ActionButton>
            <ActionButton
              variant="emerald"
              fullWidth
              onClick={() => handleSelectCategory('all')}
            >
              <span>تجربة جميع المحاور ({TRAP_HUNTER_EXERCISES.length})</span>
            </ActionButton>
          </div>
        </GlassCard>
      ) : (
        <div className="space-y-3.5 relative">
          <ConfettiBurst burstKey={confettiKey} intense={streak >= 2} />

          {/* شريط التقدم وعدّاد النقاط والسلسلة المتتالية */}
          <GlassCard className="p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
              <span className="font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                التمرين {index + 1} من {total}
              </span>
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-bold"
                  style={
                    streak >= 2
                      ? {
                          backgroundColor: 'rgba(249, 115, 22, 0.16)',
                          borderColor: 'var(--accent-gold)',
                          color: 'var(--accent-gold-text)',
                        }
                      : {
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }
                  }
                >
                  <Flame className="w-3.5 h-3.5 text-orange-500" />
                  <span>سلسلة: {streak}</span>
                </span>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-bold text-[11px]"
                  style={{
                    backgroundColor: 'var(--accent-islamic-soft)',
                    borderColor: 'var(--accent-islamic-border)',
                    color: 'var(--accent-islamic-text)',
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>النقاط: {score}/{total}</span>
                </span>
              </div>
            </div>
            <div
              className="h-2 rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.round(((index + (answered ? 1 : 0)) / Math.max(1, total)) * 100)}%`,
                  background: 'linear-gradient(270deg, var(--accent-islamic), var(--accent-gold))',
                }}
              />
            </div>
          </GlassCard>

          {/* بطاقة سؤال البكالوريا + بطاقة الفخ باللون الأحمر الخفيف */}
          <GlassCard goldBorder className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
              <span
                className="px-2.5 py-0.5 rounded-full border font-bold"
                style={{
                  backgroundColor: 'var(--accent-islamic-soft)',
                  borderColor: 'var(--accent-islamic-border)',
                  color: 'var(--accent-islamic-text)',
                }}
              >
                {current.unitLabel}
              </span>
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-bold"
                style={{
                  backgroundColor: 'var(--warning-bg)',
                  borderColor: 'var(--warning-border)',
                  color: 'var(--warning-text)',
                }}
              >
                <ShieldAlert className="w-3 h-3" />
                <span>{current.trapType}</span>
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                سؤال البكالوريا:
              </div>
              <p className="font-question text-sm sm:text-base font-bold leading-relaxed">
                {current.bacQuestion}
              </p>
              <div
                className="rounded-xl border p-3 text-center"
                style={{
                  backgroundColor: 'var(--accent-islamic-soft)',
                  borderColor: 'var(--accent-islamic-border)',
                }}
              >
                <p className="font-quran text-sm sm:text-base font-bold leading-loose">
                  {current.sanad}
                </p>
              </div>
            </div>

            {/* بطاقة «الفخ الذي وقع فيه التلميذ» باللون الأحمر الخفيف */}
            <div
              className="rounded-2xl border-2 p-3.5 space-y-1"
              style={{
                backgroundColor: 'var(--error-bg)',
                borderColor: 'var(--error-border)',
              }}
            >
              <div
                className="text-[11px] font-extrabold flex items-center gap-1.5"
                style={{ color: 'var(--error-badge)' }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>الفخ الذي وقع فيه التلميذ (إجابة افتراضية خاطئة):</span>
              </div>
              <p
                className="font-question text-xs sm:text-sm font-bold leading-relaxed"
                style={{ color: 'var(--error-text)' }}
              >
                «{current.studentWrongAnswer}»
              </p>
            </div>

            <div className="pt-1 space-y-2">
              <p
                className="font-display text-xs sm:text-sm font-extrabold"
                style={{ color: 'var(--accent-gold-text)' }}
              >
                اكتشف الخطأ المنهجي في هذه الإجابة:
              </p>

              {current.options.map((opt, optIdx) => {
                const isRight = answered && optIdx === current.correctIndex;
                const isWrongPicked =
                  answered && optIdx === picked && optIdx !== current.correctIndex;

                let style: React.CSSProperties = {
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                };
                if (isRight) {
                  style = {
                    backgroundColor: 'var(--success-bg)',
                    borderColor: 'var(--success-border)',
                    color: 'var(--success-text)',
                  };
                } else if (isWrongPicked) {
                  style = {
                    backgroundColor: 'var(--error-bg)',
                    borderColor: 'var(--error-border)',
                    color: 'var(--error-text)',
                  };
                } else if (answered) {
                  style = {
                    backgroundColor: 'var(--bg-surface-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                    opacity: 0.72,
                  };
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    disabled={answered}
                    onClick={() => handlePick(optIdx)}
                    style={style}
                    className={
                      'tactile-press w-full min-h-[52px] text-right p-3 rounded-xl border flex items-start gap-2.5 transition ' +
                      (isRight ? 'animate-success-glow ' : '') +
                      (shakeIdx === optIdx ? 'animate-shake-x ' : '')
                    }
                  >
                    <span
                      className="w-6 h-6 rounded-lg border flex items-center justify-center text-xs font-bold shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-gold)',
                        color: 'var(--accent-gold-text)',
                      }}
                    >
                      {OPTION_LABELS[optIdx]}
                    </span>
                    <span className="font-question flex-1 text-xs sm:text-sm leading-relaxed">
                      {opt}
                    </span>
                    {isRight && (
                      <CheckCircle2
                        className="w-4 h-4 shrink-0 mt-0.5"
                        style={{ color: 'var(--success-badge)' }}
                      />
                    )}
                    {isWrongPicked && (
                      <XCircle
                        className="w-4 h-4 shrink-0 mt-0.5"
                        style={{ color: 'var(--error-badge)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* بطاقة «القاعدة المنهجية الذهبية» باللون الأخضر */}
            {answered && (
              <div
                className="animate-fade-slide-up rounded-2xl border-2 p-4 space-y-2.5"
                style={{
                  backgroundColor: 'var(--success-bg)',
                  borderColor: 'var(--success-border)',
                  color: 'var(--success-text)',
                }}
              >
                <div
                  className="font-display text-xs sm:text-sm font-extrabold flex items-center gap-1.5"
                  style={{ color: 'var(--success-badge)' }}
                >
                  <BookOpenCheck className="w-4 h-4 shrink-0" />
                  <span>التصحيح النموذجي والقاعدة المنهجية الذهبية</span>
                </div>

                <p className="font-question text-xs sm:text-sm font-bold leading-relaxed">
                  ✓ {current.modelCorrection}
                </p>

                <div
                  className="pt-2 border-t flex items-start gap-2 text-xs leading-relaxed"
                  style={{ borderColor: 'var(--success-border)' }}
                >
                  <Lightbulb
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--accent-gold)' }}
                  />
                  <span>
                    <strong>القاعدة الذهبية: </strong>
                    {current.methodologyRule}
                  </span>
                </div>
              </div>
            )}

            {answered && (
              <ActionButton variant="emerald" fullWidth onClick={handleNext}>
                <span>{index === total - 1 ? 'عرض النتيجة النهائية' : 'التمرين التالي'}</span>
                <ArrowLeft className="w-4 h-4" />
              </ActionButton>
            )}
          </GlassCard>
        </div>
      )}

      <SupervisorFooter />
    </div>
  );
};
