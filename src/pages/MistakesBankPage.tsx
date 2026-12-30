import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Lightbulb,
  Play,
  Sparkles,
  Trash2,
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
import { SupervisorFooter } from '../components/RichIslamicContent';
import { recordQuestionAnswered } from '../services/dailyStreak';
import {
  getMasteredMistakesCount,
  getMistakesBank,
  MASTERY_STREAK_REQUIRED,
  recordMistakePracticeAttempt,
  removeMistakeEntry,
  subscribeMistakesBank,
  type MistakeBankEntry,
} from '../services/mistakesBank';
import type { OptionKey } from '../types';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];
const OPTION_LABELS: Record<OptionKey, string> = { A: 'أ', B: 'ب', C: 'ج', D: 'د' };

export const MistakesBankPage: React.FC = () => {
  const { navigate } = useApp();
  const { playFeedback } = useTheme();

  const [mistakes, setMistakes] = useState<MistakeBankEntry[]>(() =>
    getMistakesBank().filter((m) => m.subject === 'islamic'),
  );
  const [masteredCount, setMasteredCount] = useState(() => getMasteredMistakesCount());

  // وضع جلسة التمرين على الأخطاء
  const [practicing, setPracticing] = useState(false);
  const [queue, setQueue] = useState<MistakeBankEntry[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [picked, setPicked] = useState<OptionKey | null>(null);
  const [masteredNotice, setMasteredNotice] = useState<string | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);

  useEffect(() => {
    return subscribeMistakesBank(() => {
      setMistakes(getMistakesBank().filter((m) => m.subject === 'islamic'));
      setMasteredCount(getMasteredMistakesCount());
    });
  }, []);

  const filtered = mistakes;

  const startPracticeSession = () => {
    if (filtered.length === 0) return;
    playFeedback('tap');
    setQueue([...filtered]);
    setQIndex(0);
    setPicked(null);
    setMasteredNotice(null);
    setPracticing(true);
  };

  const currentQ = queue[qIndex];

  const handlePracticePick = (opt: OptionKey) => {
    if (!currentQ || picked !== null) return;
    setPicked(opt);
    recordQuestionAnswered(1);

    const isRight = opt === currentQ.correctOption;
    const outcome = recordMistakePracticeAttempt(currentQ.id, isRight);

    if (isRight) {
      playFeedback('success');
      setConfettiKey((k) => k + 1);
      if (outcome.mastered) {
        setMasteredNotice('🏆 أحسنت! أتقنت هذا السؤال (إجابتان متتاليتان صحيحتان) وحُذف تلقائياً من بنك أخطائك!');
      } else {
        setMasteredNotice(
          `✨ إجابة صحيحة (1/${MASTERY_STREAK_REQUIRED})! أجب عنه صحيحاً مرة أخرى لاحقاً لإتقانه نهائياً.`,
        );
      }
    } else {
      playFeedback('error');
      setMasteredNotice(null);
    }
  };

  const handlePracticeNext = () => {
    playFeedback('tap');
    if (qIndex < queue.length - 1) {
      setQIndex((i) => i + 1);
      setPicked(null);
      setMasteredNotice(null);
    } else {
      setPracticing(false);
      setPicked(null);
      setMasteredNotice(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playFeedback('tap');
            if (practicing) {
              setPracticing(false);
            } else {
              navigate('home');
            }
          }}
          className="tactile-press inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
          style={{ color: 'var(--accent-gold-text)' }}
        >
          <ArrowRight className="w-4 h-4" />
          <span>{practicing ? 'العودة لقائمة الأخطاء' : 'العودة للرئيسية'}</span>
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
        backgroundImage="/images/portals/mistakes-bank.webp"
        badge="قاعدة الإتقان: إجابتان متتاليتان صحيحتان ← حذف تلقائي"
        title="بنك «أخطائي» الذكي"
        subtitle="كل سؤال تخطئ فيه عبر المنصة يُحفظ هنا تلقائياً لتراجعه وتتقنه نهائياً قبل يوم البكالوريا"
      />

      {practicing && currentQ ? (
        <div className="space-y-3.5 relative">
          <ConfettiBurst burstKey={confettiKey} intense={Boolean(masteredNotice?.includes('أتقنت'))} />

          <GlassCard goldBorder className="p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold" style={{ color: 'var(--accent-gold-text)' }}>
                سؤال المراجعة {qIndex + 1} من {queue.length}
              </span>
              <span
                className="px-2.5 py-0.5 rounded-full border text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--accent-islamic-soft)',
                  borderColor: 'var(--accent-islamic-border)',
                  color: 'var(--accent-islamic-text)',
                }}
              >
                {currentQ.lessonName}
              </span>
            </div>

            <p className="font-question text-sm sm:text-base font-bold leading-relaxed">
              {currentQ.questionText}
            </p>

            <div className="space-y-2">
              {OPTION_KEYS.map((key) => {
                const answered = picked !== null;
                const isRight = answered && key === currentQ.correctOption;
                const isWrong = answered && key === picked && key !== currentQ.correctOption;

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
                } else if (isWrong) {
                  style = {
                    backgroundColor: 'var(--error-bg)',
                    borderColor: 'var(--error-border)',
                    color: 'var(--error-text)',
                  };
                }

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={answered}
                    onClick={() => handlePracticePick(key)}
                    style={style}
                    className="tactile-press w-full min-h-[50px] text-right p-3 rounded-xl border flex items-start gap-2.5 transition"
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
                      {currentQ.options[key]}
                    </span>
                    {isRight && (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--success-badge)' }} />
                    )}
                    {isWrong && (
                      <XCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--error-badge)' }} />
                    )}
                  </button>
                );
              })}
            </div>

            {masteredNotice && (
              <div
                className="animate-fade-slide-up rounded-xl border p-3 text-xs font-bold flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--success-bg)',
                  borderColor: 'var(--success-border)',
                  color: 'var(--success-badge)',
                }}
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{masteredNotice}</span>
              </div>
            )}

            {picked !== null && currentQ.explanation && (
              <div
                className="animate-fade-slide-up rounded-xl border p-3 text-xs leading-relaxed flex items-start gap-2"
                style={{
                  backgroundColor: 'var(--info-bg)',
                  borderColor: 'var(--info-border)',
                  color: 'var(--info-text)',
                }}
              >
                <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} />
                <span>
                  <strong>التعليل: </strong>
                  {currentQ.explanation}
                </span>
              </div>
            )}

            {picked !== null && (
              <ActionButton variant="emerald" fullWidth onClick={handlePracticeNext}>
                <span>{qIndex === queue.length - 1 ? 'إنهاء جلسة التصحيح' : 'السؤال التالي'}</span>
                <ArrowLeft className="w-4 h-4" />
              </ActionButton>
            )}
          </GlassCard>
        </div>
      ) : (
        <>
          {/* إحصائيات بنك الأخطاء */}
          <div className="grid grid-cols-2 gap-2.5">
            <GlassCard className="p-3.5 text-center space-y-1">
              <Brain className="w-5 h-5 mx-auto" style={{ color: 'var(--error-badge)' }} />
              <div className="font-display text-xl font-extrabold">{mistakes.length}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                سؤال بانتظار الإتقان
              </div>
            </GlassCard>

            <GlassCard goldBorder className="p-3.5 text-center space-y-1">
              <Trophy className="w-5 h-5 mx-auto" style={{ color: 'var(--accent-gold)' }} />
              <div
                className="font-display text-xl font-extrabold"
                style={{ color: 'var(--accent-islamic-text)' }}
              >
                {masteredCount}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                سؤال أتقنته نهائياً ✓
              </div>
            </GlassCard>
          </div>

          {filtered.length === 0 ? (
            <GlassCard goldBorder className="p-6 text-center space-y-3">
              <CheckCircle2
                className="w-10 h-10 mx-auto"
                style={{ color: 'var(--success-badge)' }}
              />
              <h3 className="font-display text-base font-extrabold">
                سجلّ أخطائك نظيف تماماً!
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                لا توجد أخطاء متراكمة في هذا التصنيف. عند إجابتك خطأً عن أي سؤال في التحديات أو المبارزة سيُحفظ هنا تلقائياً لتراجعه حتى تتقنه.
              </p>
              <ActionButton variant="emerald" onClick={() => navigate('groups')}>
                <span>توجّه للتحديات الآن</span>
              </ActionButton>
            </GlassCard>
          ) : (
            <>
              <ActionButton variant="gold" fullWidth onClick={startPracticeSession}>
                <Play className="w-4 h-4" />
                <span>ابدأ اختبار أخطائي الآن ({filtered.length} سؤال)</span>
              </ActionButton>

              <div className="space-y-2.5">
                {filtered.map((item) => (
                  <GlassCard key={item.id} className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: 'var(--accent-islamic-soft)',
                              borderColor: 'var(--accent-islamic-border)',
                              color: 'var(--accent-islamic-text)',
                            }}
                          >
                            {item.lessonName}
                          </span>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                            style={{
                              backgroundColor: 'var(--bg-surface-subtle)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--accent-gold-text)',
                            }}
                          >
                            التقدم نحو الإتقان: {item.consecutiveCorrect}/{MASTERY_STREAK_REQUIRED}
                          </span>
                        </div>
                        <p className="font-question text-xs sm:text-sm font-bold leading-relaxed">
                          {item.questionText}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          playFeedback('tap');
                          removeMistakeEntry(item.id);
                        }}
                        title="إزالة السؤال من البنك"
                        className="tactile-press p-1.5 rounded-lg border shrink-0 opacity-75 hover:opacity-100"
                        style={{
                          backgroundColor: 'var(--bg-surface-subtle)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--error-badge)',
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </GlassCard>
                ))}
              </div>
            </>
          )}
        </>
      )}

      <SupervisorFooter />
    </div>
  );
};
